if isClient() then
    return
end

local LOG_PREFIX = "[ActivityTracker] "
local MODDATA_KEY = "POTD_ActivityTracker"

local function log(msg)
    print(LOG_PREFIX .. tostring(msg))
end

-- ======================================================================
--  Throttled transmit
-- ======================================================================
-- Instead of broadcasting the full ModData table on every single
-- IncrementStat, we mark a dirty flag and flush once per game-minute.
-- Reset / admin commands still transmit immediately (they are rare and
-- the client needs the updated state right away).

local transmitDirty = false

local function flushTransmit()
    if transmitDirty then
        ModData.transmit(MODDATA_KEY)
        transmitDirty = false
    end
end

-- Initialize persistent ModData
local function initActivityTrackerData(isNewGame)
    local data = ModData.getOrCreate(MODDATA_KEY)
    log("ModData initialized.")
end

-- Handle client commands
local function onClientCommand(module, command, player, args)
    if module ~= "ActivityTracker" then return end

    local username = player:getUsername()
    if not username or username == "" then return end

    local data = ModData.getOrCreate(MODDATA_KEY)

    if command == "IncrementStat" then
        local category = args and args.category
        local delta = args and tonumber(args.delta)
        if not category or category == "" then return end
        if not delta or delta <= 0 then return end

        if not data[username] then
            data[username] = {}
        end

        data[username][category] = (data[username][category] or 0) + delta

        -- Mark dirty — the periodic timer will broadcast to all clients
        transmitDirty = true

    elseif command == "ResetStat" then
        local category = args and args.category
        if not category or category == "" then return end
        if data[username] then
            data[username][category] = 0
        end
        ModData.transmit(MODDATA_KEY)  -- immediate: client needs fresh state
        log(username .. " | " .. category .. " reset.")

    elseif command == "ResetAll" then
        data[username] = {}
        ModData.transmit(MODDATA_KEY)  -- immediate
        log(username .. " | all activity stats reset.")

    -- ── Admin-only commands ──────────────────────────────────────────
    -- Called from in-game debug console by an admin player.
    elseif command == "AdminResetStat" then
        -- Verify the player is an admin
        if not player:getAccessLevel() or player:getAccessLevel() == "None" then
            log("BLOCKED: non-admin " .. username .. " attempted AdminResetStat")
            return
        end

        local target = args and args.targetUsername
        if not target or target == "" then
            log("AdminResetStat: missing targetUsername")
            return
        end

        local category = args and args.category
        if category and category ~= "" then
            if data[target] then
                data[target][category] = nil
            end
            log("ADMIN (" .. username .. ") reset " .. target .. " | " .. category)
        else
            data[target] = {}
            log("ADMIN (" .. username .. ") reset " .. target .. " | ALL stats")
        end
        ModData.transmit(MODDATA_KEY)  -- immediate
    end
end

Events.OnInitGlobalModData.Add(initActivityTrackerData)
Events.OnClientCommand.Add(onClientCommand)

-- Flush dirty ModData once per game-minute instead of on every increment
Events.EveryOneMinute.Add(flushTransmit)

log("Server ready.")
