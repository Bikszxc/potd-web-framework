if not isClient() then
    return
end

local LOG_PREFIX = "[ActivityTracker] "
local MODDATA_KEY = "POTD_ActivityTracker"

-- Read the server's loot respawn interval directly from sandbox settings.
-- Falls back to 720 hours (30 in-game days) if the setting is unavailable.
local function getLootRespawnHours()
    if SandboxVars and SandboxVars.HoursForLootRespawn then
        return SandboxVars.HoursForLootRespawn
    end
    return 720
end

ActivityTracker = ActivityTracker or {}
ActivityTracker._data = {}
ActivityTracker._synced = false

local function log(msg)
    print(LOG_PREFIX .. tostring(msg))
end

-- ======================================================================
--  ModData Sync (same pattern as KillTracker)
-- ======================================================================

local function onInitGlobalModData(isNewGame)
    ModData.request(MODDATA_KEY)
end

local function onReceiveGlobalModData(key, data)
    if key == MODDATA_KEY then
        ActivityTracker._data = data or {}
        ActivityTracker._synced = true
    end
end

--- Get a single stat for a player.
--- @param username string
--- @param category string  e.g. "distance_travelled", "fish.Bass"
--- @return number|nil
function ActivityTracker.GetStat(username, category)
    if not ActivityTracker._synced then return nil end
    if not username or not category then return nil end
    local playerData = ActivityTracker._data[username]
    if playerData and playerData[category] then
        return playerData[category]
    end
    return 0
end

--- Get ALL activity stats for a player (flat table of category -> value).
--- @param username string
--- @return table|nil
function ActivityTracker.GetAllStats(username)
    if not ActivityTracker._synced then return nil end
    return ActivityTracker._data[username]
end

-- ======================================================================
--  Helpers
-- ======================================================================

local function safeCall(fn, fallback)
    local ok, res = pcall(fn)
    if ok and res ~= nil then return res end
    return fallback
end

-- ======================================================================
--  1.  DISTANCE TRACKING
-- ======================================================================

local lastX, lastY = nil, nil
local pendingDistance = 0
local DISTANCE_SEND_INTERVAL = 10  -- batch and send every 10 game-minutes
local distanceMinuteCounter = 0

local function trackDistance()
    local player = getPlayer()
    if not player then return end

    local x = player:getX()
    local y = player:getY()

    if lastX and lastY then
        local dx = x - lastX
        local dy = y - lastY
        local dist = math.sqrt(dx * dx + dy * dy)

        -- Minimum threshold avoids floating-point noise / idle jitter.
        -- Maximum cap filters out teleport / join artifacts (sprint ≈ 360 tiles/min).
        if dist > 0.5 and dist < 500 then
            pendingDistance = pendingDistance + dist
        end
    end

    lastX = x
    lastY = y

    -- Flush accumulated distance to the server periodically
    distanceMinuteCounter = distanceMinuteCounter + 1
    if distanceMinuteCounter >= DISTANCE_SEND_INTERVAL and pendingDistance > 0 then
        sendClientCommand(player, "ActivityTracker", "IncrementStat",
            { category = "distance_travelled", delta = pendingDistance })
        pendingDistance = 0
        distanceMinuteCounter = 0
    end
end

-- ======================================================================
--  2.  CONTAINER TRACKING  (with loot-respawn-aware freshness check)
-- ======================================================================

-- Session-level dedup so we don't re-check the same container every tick
local checkedContainers = {}

-- ── Container-type → group mapping ──────────────────────────────────
-- Keys sent per loot:
--   containers_looted                          (overall total)
--   containers_looted.<group>                  (group total)
--   containers_looted.<group>.<type>           (individual type)
-- Unknown types → containers_looted.other.<type>

local CONTAINER_GROUPS = {
    -- Kitchen
    counter         = "kitchen",
    fridge          = "kitchen",
    freezer         = "kitchen",
    stove           = "kitchen",
    oven            = "kitchen",
    microwave       = "kitchen",
    overhead        = "kitchen",
    dishwasher      = "kitchen",

    -- Bedroom
    dresser         = "bedroom",
    wardrobe        = "bedroom",
    sidetable       = "bedroom",
    closet          = "bedroom",

    -- Bathroom
    medicine        = "bathroom",
    bathroom        = "bathroom",

    -- Storage
    shelves         = "storage",
    metal_shelves   = "storage",
    crate           = "storage",
    cardboardbox    = "storage",
    locker          = "storage",
    militarylocker  = "storage",
    filingcabinet   = "storage",
    toolbox         = "storage",
    safe            = "storage",

    -- Commercial
    displaycase     = "commercial",
    shelvesmag      = "commercial",
    clothingrack    = "commercial",
    cashregister    = "commercial",
    vendingsnack    = "commercial",
    vendingpop      = "commercial",
    vendingfood     = "commercial",

    -- Office / Desk
    desk            = "office",
    officedrawers   = "office",

    -- Outdoor
    dumpster        = "outdoor",
    bin             = "outdoor",
    mailbox         = "outdoor",
    barbecue        = "outdoor",
    composter       = "outdoor",
    garage_storage  = "outdoor",
    logs            = "outdoor",
    fireplace       = "outdoor",
    campfire        = "outdoor",

    -- Vehicle (filtered out by isPlayerOwnedOrVehicle, listed for safety)
    trunk           = "vehicle",
    glovebox        = "vehicle",
    seatfloor       = "vehicle",
    trailertrunk    = "vehicle",
}

local function getContainerGroup(containerType)
    if not containerType or containerType == "" then return "other", "unknown" end
    local lower = string.lower(tostring(containerType))
    local group = CONTAINER_GROUPS[lower]
    if group then
        return group, lower
    end
    return "other", lower
end

local function isInSafehouse(sq)
    if not sq then return false end
    if not SafeHouse or type(SafeHouse.getSafehouseList) ~= "function" then return false end

    local x = sq:getX()
    local y = sq:getY()
    local list = safeCall(function() return SafeHouse.getSafehouseList() end)
    if not list then return false end

    local size = safeCall(function() return list:size() end, 0) or 0
    for i = 0, size - 1 do
        local sh = safeCall(function() return list:get(i) end)
        if sh then
            local x1 = safeCall(function() return sh:getX() end, 0)
            local y1 = safeCall(function() return sh:getY() end, 0)
            local x2 = safeCall(function() return sh:getX2() end, 0)
            local y2 = safeCall(function() return sh:getY2() end, 0)
            if x >= x1 and x <= x2 and y >= y1 and y <= y2 then
                return true
            end
        end
    end
    return false
end

-- Override ISInventoryTransferAction:perform so a container only counts
-- as "looted" when the player ACTUALLY TAKES an item from it.
-- Also detects DEPOSITS (player → world container) to mark containers
-- as player-stocked, preventing artificial loot counts.
local containerLootHooked = false

local function hookContainerLoot()
    if containerLootHooked then return end
    if type(ISInventoryTransferAction) ~= "table" then return end
    if type(ISInventoryTransferAction.perform) ~= "function" then return end

    local origPerform = ISInventoryTransferAction.perform

    ISInventoryTransferAction.perform = function(self)
        local ok, err = pcall(origPerform, self)
        if not ok then log("Transfer perform error: " .. tostring(err)) end

        -- Only track for the local player
        local player = self.character
        if not player then return end
        local localPlayer = getPlayer()
        if not localPlayer or player ~= localPlayer then return end

        local srcContainer = self.srcContainer
        local destContainer = self.destContainer

        -- ── DEPOSIT detection: player → world container ──
        -- Mark the destination as player-stocked so it won't count as loot later.
        if destContainer then
            local destParent = safeCall(function() return destContainer:getParent() end)
            if destParent
                and not instanceof(destParent, "IsoPlayer")
                and not instanceof(destParent, "IsoSurvivor")
                and not instanceof(destParent, "BaseVehicle")
                and instanceof(destParent, "IsoObject") then
                local destModData = safeCall(function() return destParent:getModData() end)
                if destModData then
                    destModData["POTD_playerStocked"] = safeCall(
                        function() return getGameTime():getWorldAgeHours() end, 0)
                end
            end
        end

        -- ── LOOT detection: world container → player ──
        if not srcContainer then return end

        local parent = safeCall(function() return srcContainer:getParent() end)
        if not parent then return end

        -- ── OBJECT TYPE FILTERS ──────────────────────────────────────
        -- Skip: player inventory / survivor inventory
        if instanceof(parent, "IsoPlayer") then return end
        if instanceof(parent, "IsoSurvivor") then return end
        -- Skip: vehicle containers (trunk, glovebox, seat)
        if instanceof(parent, "BaseVehicle") then return end
        -- Skip: dead bodies (zombies / player corpses)
        if instanceof(parent, "IsoDeadBody") then return end
        -- Skip: bags/items dropped on the ground (IsoWorldInventoryObject)
        if instanceof(parent, "IsoWorldInventoryObject") then return end
        -- Skip: player-built furniture/containers (carpentry constructions)
        if instanceof(parent, "IsoThumpable") then return end
        -- Must be a generic world object at this point
        if not instanceof(parent, "IsoObject") then return end

        -- ── CONTAINER TYPE FILTERS ───────────────────────────────────
        local cType = safeCall(function() return srcContainer:getType() end, "")
        if not cType or cType == "" then return end
        local cTypeLower = string.lower(tostring(cType))

        -- Skip: floor containers (items on the ground, not in furniture)
        if cTypeLower == "floor" or cTypeLower == "none" then return end
        -- Skip: body/corpse inventory containers
        if cTypeLower == "inventorymale" or cTypeLower == "inventoryfemale" then return end

        -- ── WORLD POSITION CHECKS ────────────────────────────────────
        local sq = safeCall(function() return parent:getSquare() end)
        if not sq then return end

        -- Skip: containers inside safehouses
        if isInSafehouse(sq) then return end

        -- ── PLAYER-BUILT OBJECT CHECK (modData) ─────────────────────
        -- Objects built via carpentry often have specific modData markers.
        local parentModData = safeCall(function() return parent:getModData() end)
        if parentModData then
            -- "yourBuild" is set by PZ on player-crafted structures
            if parentModData["yourBuild"] then return end
            -- Some mods mark placed objects
            if parentModData["placed"] then return end
        end

        -- ── DEDUP (session-level) ────────────────────────────────────
        local containerKey = sq:getX() .. "_" .. sq:getY() .. "_" .. sq:getZ() .. "_" .. cTypeLower

        if checkedContainers[containerKey] then return end

        -- ── FRESHNESS CHECK (loot-respawn aware) ─────────────────────
        local objModData = parentModData or safeCall(function() return parent:getModData() end)
        local now = safeCall(function() return getGameTime():getWorldAgeHours() end, 0)
        local respawnHours = getLootRespawnHours()

        -- Already looted within the respawn window
        local lootedAt = objModData and objModData["POTD_lootedAt"]
        if lootedAt then
            if (now - lootedAt) < respawnHours then
                checkedContainers[containerKey] = true
                return
            end
        end

        -- ── PLAYER-STOCKED CHECK ─────────────────────────────────────
        -- If any player deposited items into this container recently,
        -- don't count it as "looted" (prevents deposit-then-loot abuse).
        local playerStockedAt = objModData and objModData["POTD_playerStocked"]
        if playerStockedAt then
            if (now - playerStockedAt) < respawnHours then
                checkedContainers[containerKey] = true
                return
            end
        end

        -- ── ALL CHECKS PASSED — count this container as looted ───────
        if objModData then
            objModData["POTD_lootedAt"] = now
        end
        checkedContainers[containerKey] = true

        -- Resolve container type → group
        local group, typeName = getContainerGroup(cType)

        -- 1) Overall total
        sendClientCommand(player, "ActivityTracker", "IncrementStat",
            { category = "containers_looted", delta = 1 })
        -- 2) Group total  (e.g. containers_looted.kitchen)
        sendClientCommand(player, "ActivityTracker", "IncrementStat",
            { category = "containers_looted." .. group, delta = 1 })
        -- 3) Individual type  (e.g. containers_looted.kitchen.fridge)
        sendClientCommand(player, "ActivityTracker", "IncrementStat",
            { category = "containers_looted." .. group .. "." .. typeName, delta = 1 })
    end

    containerLootHooked = true
    log("Container loot hooks attached.")
end

-- ======================================================================
--  3.  FISH TRACKING  (by fish type)
-- ======================================================================
-- We override ISFishingAction:perform to snapshot the player's inventory
-- before and after.  Any new items gained during a fishing action are
-- counted as fish catches, keyed by item type (e.g. "fish.Bass").

local fishingHooked = false

local function countFishItems(player)
    local counts = {}
    local inv = safeCall(function() return player:getInventory() end)
    if not inv then return counts end
    local items = safeCall(function() return inv:getItems() end)
    if not items then return counts end
    local size = safeCall(function() return items:size() end, 0) or 0

    for i = 0, size - 1 do
        local item = safeCall(function() return items:get(i) end)
        if item then
            local fullType = safeCall(function() return item:getFullType() end, "")
            if fullType and fullType ~= "" then
                counts[fullType] = (counts[fullType] or 0) + 1
            end
        end
    end
    return counts
end

local function hookFishing()
    if fishingHooked then return end
    if type(ISFishingAction) ~= "table" then return end
    if type(ISFishingAction.perform) ~= "function" then return end

    local origPerform = ISFishingAction.perform

    ISFishingAction.perform = function(self)
        local player = self.character
        local beforeCounts = countFishItems(player)

        local ok, err = pcall(origPerform, self)
        if not ok then log("Fishing perform error: " .. tostring(err)) end

        local afterCounts = countFishItems(player)

        -- Detect new items gained during the fishing action
        for fullType, afterCount in pairs(afterCounts) do
            local beforeCount = beforeCounts[fullType] or 0
            local diff = afterCount - beforeCount
            if diff > 0 then
                -- Strip module prefix ("Base.Bass" -> "Bass")
                local shortName = tostring(fullType):match("%.(.+)$") or tostring(fullType)
                if player then
                    sendClientCommand(player, "ActivityTracker", "IncrementStat",
                        { category = "fish." .. shortName, delta = diff })
                    sendClientCommand(player, "ActivityTracker", "IncrementStat",
                        { category = "fish_total", delta = diff })
                end
            end
        end
    end

    fishingHooked = true
    log("Fishing hooks attached.")
end

-- ======================================================================
--  4.  ITEMS CRAFTED  (categorised by display-category)
-- ======================================================================
-- We override ISCraftAction:perform and categorise the result item.
-- Counters use the key prefix "crafted." (e.g. "crafted.Weapon").

local craftingHooked = false

local function hookCrafting()
    if craftingHooked then return end
    if type(ISCraftAction) ~= "table" then return end
    if type(ISCraftAction.perform) ~= "function" then return end

    local origPerform = ISCraftAction.perform

    ISCraftAction.perform = function(self)
        local ok, err = pcall(origPerform, self)
        if not ok then log("Craft perform error: " .. tostring(err)) end

        local player = self.character
        if not player then return end

        local recipe = self.recipe
        if not recipe then return end

        local resultType = safeCall(function() return recipe:getResult():getFullType() end)
        if not resultType or resultType == "" then return end

        -- Try to resolve the display category from the script manager
        local category = "Other"
        local scriptMgr = safeCall(function() return getScriptManager() end)
        if scriptMgr then
            local scriptItem = safeCall(function() return scriptMgr:getItem(resultType) end)
            if scriptItem then
                local dc = safeCall(function() return scriptItem:getDisplayCategory() end)
                if dc and dc ~= "" then
                    category = tostring(dc)
                end
            end
        end

        sendClientCommand(player, "ActivityTracker", "IncrementStat",
            { category = "crafted." .. category, delta = 1 })
        sendClientCommand(player, "ActivityTracker", "IncrementStat",
            { category = "crafted_total", delta = 1 })
    end

    craftingHooked = true
    log("Crafting hooks attached.")
end

-- ======================================================================
--  5.  MECHANICS REPAIRED
-- ======================================================================

local function onMechanicActionDone(character, success, vehicleId, partId)
    if not success then return end
    local player = getPlayer()
    if not player then return end
    -- Only count the local player's actions
    if character ~= player then return end

    sendClientCommand(player, "ActivityTracker", "IncrementStat",
        { category = "mechanics_repaired", delta = 1 })
end

-- ======================================================================
--  6.  CROPS HARVESTED  (by crop type)
-- ======================================================================
-- Override ISHarvestPlantAction:perform to detect harvests.
-- Keys: crops_harvested.<CropType> + crops_harvested (total)

local harvestHooked = false

local function hookHarvest()
    if harvestHooked then return end
    if type(ISHarvestPlantAction) ~= "table" then return end
    if type(ISHarvestPlantAction.perform) ~= "function" then return end

    local origPerform = ISHarvestPlantAction.perform

    ISHarvestPlantAction.perform = function(self)
        local ok, err = pcall(origPerform, self)
        if not ok then log("Harvest perform error: " .. tostring(err)) end

        local player = self.character
        if not player then return end

        -- Resolve crop type from the plant object
        local cropType = "Unknown"
        local plant = self.plant
        if plant then
            -- Try to get the seed name / type from the plant
            local pType = safeCall(function() return plant:getSeedName() end)
            if not pType or pType == "" then
                pType = safeCall(function() return plant:getPlantName() end)
            end
            if not pType or pType == "" then
                -- Fallback: use the object name
                pType = safeCall(function() return plant:getObjectName() end)
            end
            if pType and pType ~= "" then
                cropType = tostring(pType)
            end
        end

        sendClientCommand(player, "ActivityTracker", "IncrementStat",
            { category = "crops_harvested." .. cropType, delta = 1 })
        sendClientCommand(player, "ActivityTracker", "IncrementStat",
            { category = "crops_harvested", delta = 1 })
    end

    harvestHooked = true
    log("Harvest hooks attached.")
end

-- ======================================================================
--  7.  TREES CHOPPED
-- ======================================================================
-- Override ISChopTreeAction:perform to count trees chopped.

local chopTreeHooked = false

local function hookChopTree()
    if chopTreeHooked then return end
    if type(ISChopTreeAction) ~= "table" then return end
    if type(ISChopTreeAction.perform) ~= "function" then return end

    local origPerform = ISChopTreeAction.perform

    ISChopTreeAction.perform = function(self)
        local ok, err = pcall(origPerform, self)
        if not ok then log("ChopTree perform error: " .. tostring(err)) end

        local player = self.character
        if not player then return end

        sendClientCommand(player, "ActivityTracker", "IncrementStat",
            { category = "trees_chopped", delta = 1 })
    end

    chopTreeHooked = true
    log("Chop tree hooks attached.")
end

-- ======================================================================
--  Death Reset
-- ======================================================================

local function onPlayerDeath(player)
    if not player then return end
    -- Flush any unsent distance before resetting
    if pendingDistance > 0 then
        sendClientCommand(player, "ActivityTracker", "IncrementStat",
            { category = "distance_travelled", delta = pendingDistance })
    end
    sendClientCommand(player, "ActivityTracker", "ResetAll", {})
    -- Clear client-side tracking state
    lastX, lastY = nil, nil
    pendingDistance = 0
    distanceMinuteCounter = 0
    checkedContainers = {}
    log("Player died — all activity stats reset.")
end

-- ======================================================================
--  Event Registration
-- ======================================================================

Events.OnInitGlobalModData.Add(onInitGlobalModData)
Events.OnReceiveGlobalModData.Add(onReceiveGlobalModData)
Events.OnPlayerDeath.Add(onPlayerDeath)

-- Periodic trackers (every game-minute)
Events.EveryOneMinute.Add(function()
    trackDistance()
end)

-- Deferred hooks — set up after all mods have loaded their classes
Events.OnCreatePlayer.Add(function()
    hookContainerLoot()
    hookFishing()
    hookCrafting()
    hookHarvest()
    hookChopTree()
    -- Reset positional tracking on new character
    lastX, lastY = nil, nil
    pendingDistance = 0
    distanceMinuteCounter = 0
    checkedContainers = {}
end)

-- Mechanics event (may not exist in every PZ version)
if Events.OnMechanicActionDone then
    Events.OnMechanicActionDone.Add(onMechanicActionDone)
end

-- ======================================================================
--  Admin helpers (in-game debug console)
-- ======================================================================
-- Usage from the in-game Lua debug console (admin only):
--   AdminResetStat("username", "distance_travelled")   -- reset one stat
--   AdminResetStat("username")                          -- reset ALL stats

function AdminResetStat(username, category)
    local player = getPlayer()
    if not player then
        print("[ActivityTracker] No local player found.")
        return
    end
    sendClientCommand(player, "ActivityTracker", "AdminResetStat", {
        targetUsername = username or "",
        category = category or ""
    })
    print("[ActivityTracker] AdminResetStat sent for: " .. tostring(username))
end

log("Client ready.")
