-- ============================================================
-- ItemLookupServer.lua
-- Server-side mod: polls request.txt, resolves item data,
-- writes response.json with icon_name for bridge to find.
-- ============================================================

local json = require("ItemLookup/json")

-- ============================================================
-- 1. CONFIGURATION
-- ============================================================

-- Relative to Zomboid user Lua directory (PZ resolves this automatically)
local LOOKUP_DIR = "ItemLookup"

-- ============================================================
-- 2. FILE I/O HELPERS (PZ built-in)
-- ============================================================

local function readFile(filePath)
    local reader = getFileReader(filePath, false)
    if not reader then return nil end

    local content = ""
    local line = reader:readLine()
    while line ~= nil do
        if content ~= "" then content = content .. "\n" end
        content = content .. line
        line = reader:readLine()
    end
    reader:close()
    return content
end

local function writeFile(filePath, content)
    local writer = getFileWriter(filePath, true, false)
    writer:write(content)
    writer:close()
end

local function deleteFile(filePath)
    local writer = getFileWriter(filePath, true, false)
    writer:write("")
    writer:close()
end

local function fileExists(filePath)
    local reader = getFileReader(filePath, false)
    if reader then
        reader:close()
        return true
    end
    return false
end

-- ============================================================
-- 3. ITEM PROPERTY EXTRACTION
-- ============================================================

local function safeCall(obj, methodName)
    local ok, result = pcall(function() return obj[methodName](obj) end)
    if ok then return result end
    return nil
end

local function extractItemData(item)
    local data = {}

    data.item_id      = safeCall(item, "getFullName") or "Unknown"
    data.display_name = safeCall(item, "getDisplayName") or "Unknown"
    data.item_type    = safeCall(item, "getTypeString") or "Normal"
    data.weight       = safeCall(item, "getActualWeight") or 1.0

    -- Icon name (bridge will search Workshop directories for the PNG)
    local iconName = safeCall(item, "getIcon") or ""
    data.icon_name = iconName

    -- Categories
    data.categories = {}
    local cats = safeCall(item, "getCategories")
    if cats then
        for i = 0, cats:size() - 1 do
            table.insert(data.categories, cats:get(i))
        end
    end

    -- Extra data varies by type
    data.extra_data = {}
    local itemType = data.item_type

    if itemType == "Weapon" then
        data.extra_data.max_damage    = safeCall(item, "getMaxDamage")
        data.extra_data.min_damage    = safeCall(item, "getMinDamage")
        data.extra_data.max_range     = safeCall(item, "getMaxRange")
        data.extra_data.min_range     = safeCall(item, "getMinRange")
        data.extra_data.crit_chance   = safeCall(item, "getCriticalChance")
        data.extra_data.condition_max = safeCall(item, "getConditionMax")
        data.extra_data.is_two_handed = safeCall(item, "isRequiresEquippedBothHands")
    elseif itemType == "Food" then
        data.extra_data.hunger_change  = safeCall(item, "getHungerChange")
        data.extra_data.thirst_change  = safeCall(item, "getThirstChange")
        data.extra_data.boredom_change = safeCall(item, "getBoredomChange")
        data.extra_data.unhappy_change = safeCall(item, "getUnhappyChange")
        data.extra_data.calories       = safeCall(item, "getCalories")
    elseif itemType == "Clothing" then
        data.extra_data.bite_defense    = safeCall(item, "getBiteDefense")
        data.extra_data.scratch_defense = safeCall(item, "getScratchDefense")
        data.extra_data.insulation      = safeCall(item, "getInsulation")
        data.extra_data.wind_resistance = safeCall(item, "getWindresistance")
    end

    return data
end

-- ============================================================
-- 4. MAIN POLLING LOGIC
-- ============================================================

local POLL_INTERVAL_TICKS = 300 -- ~5 seconds at 60 TPS
local tickCounter = 0

local function onTick()
    tickCounter = tickCounter + 1
    if tickCounter < POLL_INTERVAL_TICKS then return end
    tickCounter = 0

    local requestPath  = LOOKUP_DIR .. "/request.txt"
    local responsePath = LOOKUP_DIR .. "/response.json"

    -- Check for a pending request
    if not fileExists(requestPath) then return end

    local itemId = readFile(requestPath)
    if not itemId or itemId == "" then return end
    itemId = string.gsub(itemId, "%s+", "") -- trim whitespace

    print("[ItemLookup] Processing request: " .. itemId)

    -- Look up the item via ScriptManager
    local scriptManager = getScriptManager()
    local item = scriptManager:getItem(itemId)

    if not item then
        print("[ItemLookup] ERROR: Item not found: " .. itemId)
        local errorResponse = json.encode({
            item_id = itemId,
            error = "Item not found in ScriptManager"
        })
        writeFile(responsePath, errorResponse)
        deleteFile(requestPath)
        return
    end

    -- Extract item data
    local itemData = extractItemData(item)
    print("[ItemLookup] Resolved: " .. itemData.display_name .. " (" .. itemData.item_type .. ")")
    print("[ItemLookup] Icon name: " .. (itemData.icon_name or "NONE"))
    print("[ItemLookup] Expected icon file: Item_" .. (itemData.icon_name or "") .. ".png")

    -- Write response JSON
    writeFile(responsePath, json.encode(itemData))

    -- Delete request to signal completion
    deleteFile(requestPath)

    print("[ItemLookup] Response written for " .. itemId)
end

Events.OnTickEvenPaused.Add(onTick)
print("[ItemLookup] Server mod loaded. Polling every " .. POLL_INTERVAL_TICKS .. " ticks.")
