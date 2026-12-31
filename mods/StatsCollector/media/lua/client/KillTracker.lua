if not isClient() then
    return
end

local LOG_PREFIX = "[KillTracker] "
local MODDATA_KEY = "POTD_KillTracker"

KillTracker = KillTracker or {}
KillTracker._data = {}
KillTracker._synced = false

local function log(msg)
    print(LOG_PREFIX .. tostring(msg))
end

-- Request ModData from server on init
local function onInitGlobalModData(isNewGame)
    ModData.request(MODDATA_KEY)
end

-- Receive ModData from server
local function onReceiveGlobalModData(key, data)
    if key == MODDATA_KEY then
        KillTracker._data = data or {}
        KillTracker._synced = true
    end
end

--- Get kills for a player in a specific category.
--- Returns nil if data hasn't synced yet, 0 if no kills recorded.
--- @param username string
--- @param category string e.g. "bandits"
--- @return number|nil
function KillTracker.GetKills(username, category)
    if not KillTracker._synced then
        return nil
    end
    if not username or not category then
        return nil
    end
    local playerData = KillTracker._data[username]
    if playerData and playerData[category] then
        return playerData[category]
    end
    return 0
end

--- Get all kill categories for a player.
--- @param username string
--- @return table|nil
function KillTracker.GetAllKills(username)
    if not KillTracker._synced then
        return nil
    end
    return KillTracker._data[username]
end

-- NOTE: We do NOT hook OnZombieDead for bandit kill detection here.
-- The Bandits Mod clears zombie:setVariable("Bandit", false) in its own
-- OnZombieDead handler before ours runs, making client-side detection impossible.
-- Instead, we intercept the Bandits Mod's "IncrementBanditKills" command on the server side.

-- Detect Sprinters, DogZed, ZomBomb, Zombemic, and LeaperZed kills on zombie death
local function onZombieDead(zombie)
    local player = getPlayer()
    if not player then return end

    -- Check modded zombie types FIRST via outfit
    local isModdedZombie = false
    local outfit = zombie:getOutfitName()
    if outfit then
        local outfitStr = tostring(outfit)
        -- DogZed detection
        if outfitStr == "RadiatedDog" or outfitStr == "ShadowDog" or outfitStr == "CloneDog" then
            sendClientCommand(player, "KillTracker", "IncrementKill", { category = "dogzed" })
            isModdedZombie = true
        end
        -- ZomBomb detection
        if string.match(outfitStr, "Braven.ZomBomb") or string.match(outfitStr, "Braven.NatZomBomb") then
            sendClientCommand(player, "KillTracker", "IncrementKill", { category = "zombombs" })
            isModdedZombie = true
        end
        -- Zombemic detection
        if string.match(outfitStr, "Braven.Zombemic") or string.match(outfitStr, "Braven.NatZombemic") then
            sendClientCommand(player, "KillTracker", "IncrementKill", { category = "zombemics" })
            isModdedZombie = true
        end
        -- LeaperZed detection
        if outfitStr == "Overgrown" then
            sendClientCommand(player, "KillTracker", "IncrementKill", { category = "leaperzed" })
            isModdedZombie = true
        end
    end

    -- Sprinter detection (basic check — may not work for all PZ versions)
    if not isModdedZombie and zombie.speedType == 1 then
        sendClientCommand(player, "KillTracker", "IncrementKill", { category = "sprinters" })
    end
end

-- Reset kills on player death
local function onPlayerDeath(player)
    if not player then return end
    sendClientCommand(player, "KillTracker", "ResetKills", { category = "bandits" })
    sendClientCommand(player, "KillTracker", "ResetKills", { category = "sprinters" })
    sendClientCommand(player, "KillTracker", "ResetKills", { category = "dogzed" })
    sendClientCommand(player, "KillTracker", "ResetKills", { category = "zombombs" })
    sendClientCommand(player, "KillTracker", "ResetKills", { category = "zombemics" })
    sendClientCommand(player, "KillTracker", "ResetKills", { category = "leaperzed" })
    log("Player died, resetting all kill categories.")
end

Events.OnInitGlobalModData.Add(onInitGlobalModData)
Events.OnReceiveGlobalModData.Add(onReceiveGlobalModData)
Events.OnZombieDead.Add(onZombieDead)
Events.OnPlayerDeath.Add(onPlayerDeath)

log("Client ready.")
