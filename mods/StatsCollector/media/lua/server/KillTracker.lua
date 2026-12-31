if isClient() then
    return
end

local LOG_PREFIX = "[KillTracker] "
local MODDATA_KEY = "POTD_KillTracker"

local function log(msg)
    print(LOG_PREFIX .. tostring(msg))
end

-- Initialize persistent ModData
local function initKillTrackerData(isNewGame)
    local data = ModData.getOrCreate(MODDATA_KEY)
    log("ModData initialized.")
end

-- Handle client commands
local function onClientCommand(module, command, player, args)
    local username = player:getUsername()
    if not username or username == "" then return end

    local data = ModData.getOrCreate(MODDATA_KEY)

    -- Intercept the Bandits Mod's own kill commands (module = "Commands")
    -- This is the reliable way to track bandit kills since the Bandits Mod
    -- already sends these when a player kills a bandit or dies.
    if module == "Commands" then
        if command == "IncrementBanditKills" then
            if not data[username] then
                data[username] = {}
            end
            data[username]["bandits"] = (data[username]["bandits"] or 0) + 1
            ModData.transmit(MODDATA_KEY)
            log(username .. " killed a bandit (total: " .. tostring(data[username]["bandits"]) .. ")")
            return
        elseif command == "ResetBanditKills" then
            if data[username] then
                data[username]["bandits"] = 0
            end
            ModData.transmit(MODDATA_KEY)
            log(username .. " bandit kills reset (death).")
            return
        end
    end

    -- Handle our own KillTracker commands
    if module ~= "KillTracker" then return end

    if command == "IncrementKill" then
        local category = args and args.category
        if not category or category == "" then return end

        if not data[username] then
            data[username] = {}
        end

        data[username][category] = (data[username][category] or 0) + 1
        ModData.transmit(MODDATA_KEY)
        log(username .. " killed a " .. category .. " (total: " .. tostring(data[username][category]) .. ")")

    elseif command == "ResetKills" then
        local category = args and args.category
        if not category or category == "" then
            -- Reset all categories
            data[username] = {}
            log(username .. " all kills reset.")
        else
            -- Reset specific category
            if data[username] then
                data[username][category] = 0
            end
            log(username .. " " .. category .. " kills reset.")
        end
        ModData.transmit(MODDATA_KEY)
    end
end

Events.OnInitGlobalModData.Add(initKillTrackerData)
Events.OnClientCommand.Add(onClientCommand)

log("Server ready.")
