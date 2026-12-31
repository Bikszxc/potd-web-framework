if isClient() then
    return
end

local LOG_PREFIX = "[StatsCollector] "
local GET_ECONOMY = true
local GET_BANDIT_KILLS = true
local OUTPUT_FOLDER = "StatsCollector/players"
local ECON_STATE_FOLDER = "StatsCollector/state"

local ____pipewrench = require("lua_modules/@asledgehammer/pipewrench/PipeWrench")
local ____pwEvents = require("lua_modules/@asledgehammer/pipewrench-events/PipeWrench-Events")

local onClientCommand = ____pwEvents.onClientCommand
local getFileWriter = ____pipewrench.getFileWriter
local getFileReader = ____pipewrench.getFileReader

local playersDir
local stateDir
local economyState = {}
local economyResetAll = false
local economyHooked = false

local function log(msg)
    print(LOG_PREFIX .. tostring(msg))
end

local function fallbackEncode(value)
    local function escape(str)
        str = str:gsub("\\", "\\\\")
        str = str:gsub("\"", "\\\"")
        str = str:gsub("\b", "\\b")
        str = str:gsub("\f", "\\f")
        str = str:gsub("\n", "\\n")
        str = str:gsub("\r", "\\r")
        str = str:gsub("\t", "\\t")
        return str
    end

    local function isArray(t)
        local max = 0
        local count = 0
        for k, _ in pairs(t) do
            if type(k) ~= "number" then
                return false, 0
            end
            if k > max then
                max = k
            end
            count = count + 1
        end
        if max ~= count then
            return false, count
        end
        return true, count
    end

    local function encode(v)
        local vt = type(v)
        if vt == "nil" then
            return "null"
        elseif vt == "number" then
            return tostring(v)
        elseif vt == "boolean" then
            return v and "true" or "false"
        elseif vt == "string" then
            return "\"" .. escape(v) .. "\""
        elseif vt == "table" then
            local arr, n = isArray(v)
            if arr then
                local parts = {}
                for i = 1, n do
                    parts[#parts + 1] = encode(v[i])
                end
                return "[" .. table.concat(parts, ",") .. "]"
            else
                local parts = {}
                for k, vv in pairs(v) do
                    parts[#parts + 1] = "\"" .. escape(tostring(k)) .. "\":" .. encode(vv)
                end
                return "{" .. table.concat(parts, ",") .. "}"
            end
        else
            -- Check if it's a Java Boolean object specifically
            if vt == "userdata" and v ~= nil then
                local str = tostring(v)
                if str == "true" then return "true" end
                if str == "false" then return "false" end
            end
            return "\"\"" -- Fallback for other unknown types
        end
    end

    return encode(value)
end

local function encodeForExport(value)
    local ok2, res2 = pcall(fallbackEncode, value)
    if ok2 then
        return res2
    end
    log("fallback encode error: " .. tostring(res2))
    return nil
end

local function safeFileName(name)
    return tostring(name or "player"):gsub("[<>:\"/\\|%?%*%c]", "_")
end

local function ensureStateDir()
    if stateDir then
        return stateDir
    end
    if createFolder then
        createFolder("Lua")
        createFolder("Lua/StatsCollector")
        createFolder(ECON_STATE_FOLDER)
    end
    local dir = ECON_STATE_FOLDER
    if dir:sub(-1) ~= "/" then
        dir = dir .. "/"
    end
    stateDir = dir
    return stateDir
end

local function ensurePlayersDir()
    if playersDir then
        return playersDir
    end

    if createFolder then
        createFolder("Lua")
        createFolder("Lua/StatsCollector")
        createFolder(OUTPUT_FOLDER)
    end

    local dir = OUTPUT_FOLDER
    if dir:sub(-1) ~= "/" then
        dir = dir .. "/"
    end
    playersDir = dir
    log("Ensured players directory: " .. tostring(playersDir))
    return playersDir
end

local function writePlayerFile(username, payload)
    local dir = ensurePlayersDir()
    local safeName = safeFileName(username)
    local userDir = dir .. safeName .. "/"
    if createFolder then
        createFolder(userDir)
    end
    local fileName = userDir .. safeName .. ".json"
    local writer = getFileWriter and getFileWriter(fileName, true, false)
    if not writer then
        log("Could not open writer for " .. fileName)
        return false
    end
    writer:write(payload)
    writer:close()
    log("Wrote player file: " .. fileName)
    return true
end

local function readStateFromFile(username)
    local path = ensureStateDir() .. safeFileName(username) .. ".json"
    local reader = getFileReader and getFileReader(path, false)
    if not reader then
        return nil
    end
    local lines = {}
    local line = reader:readLine()
    while line do
        lines[#lines + 1] = line
        line = reader:readLine()
    end
    reader:close()
    local content = table.concat(lines, "\n")
    -- New format
    local lastTotal = tonumber(content:match('"lastTotal"%s*:%s*([%d%.%-%+eE]+)'))
    local earnedAccum = tonumber(content:match('"earnedAccum"%s*:%s*([%d%.%-%+eE]+)'))
    if lastTotal or earnedAccum then
        return {
            lastTotal = lastTotal or 0,
            earnedAccum = earnedAccum or 0
        }
    end
    -- Legacy fallback (prev/peak)
    local prev = tonumber(content:match('"prevTotal"%s*:%s*([%d%.%-%+eE]+)'))
    local peak = tonumber(content:match('"peakTotal"%s*:%s*([%d%.%-%+eE]+)'))
    if prev or peak then
        local v = prev or peak or 0
        return {
            lastTotal = v,
            earnedAccum = 0
        }
    end
    return nil
end

local function writeStateToFile(username, state)
    local path = ensureStateDir() .. safeFileName(username) .. ".json"
    local writer = getFileWriter and getFileWriter(path, true, false)
    if not writer then
        log("Could not open state writer for " .. path)
        return
    end
    local payload = string.format(
        '{"lastTotal":%s,"earnedAccum":%s}',
        tostring(state.lastTotal or 0),
        tostring(state.earnedAccum or 0)
    )
    writer:write(payload)
    writer:close()
end

local function getEconomyState(username)
    if not username or username == "" then
        return nil
    end
    economyState[username] = economyState[username] or readStateFromFile(username) or {}
    return economyState[username]
end

local function sumAccount(account)
    local total = 0
    if type(account) ~= "table" then
        return total
    end
    for k, v in pairs(account) do
        if k ~= "account_number" and k ~= "cash_primary" and k ~= "paycheck" then
            local num = tonumber(v)
            if num then
                total = total + num
            end
        end
    end
    return total
end

local function collectEconomy(username)
    if not GET_ECONOMY then
        return nil
    end
    local econ = BTSE and BTSE.Commands and BTSE.Commands.Economy
    if type(econ) ~= "table" or type(econ.getUserAccountBalance) ~= "function" then
        return nil
    end
    local account = econ:getUserAccountBalance(username)
    local total = sumAccount(account)
    local state = getEconomyState(username)
    if not state then
        return nil
    end
    if state.lastTotal == nil then
        state.lastTotal = total
    end
    if state.earnedAccum == nil then
        state.earnedAccum = 0
    end
    local delta = total - (state.lastTotal or 0)
    if delta > 0 then
        state.earnedAccum = (state.earnedAccum or 0) + delta
    end
    state.lastTotal = total
    local earned = state.earnedAccum or 0
    local prev = state.lastTotal or total
    return {
        data = {
            total = total,
            prevTotal = prev or 0,
            earned = earned
        },
        state = state
    }
end

local function hookEconomy()
    if not GET_ECONOMY or economyHooked then
        return
    end
    local econ = BTSE and BTSE.Commands and BTSE.Commands.Economy
    if type(econ) ~= "table" then
        return
    end

    local origModify = econ.modifyUserAccountBalance
    if type(origModify) == "function" then
        econ.modifyUserAccountBalance = function(self, username, currency, amount, playerObj, override) 
            local ok, r1, r2, r3 = pcall(origModify, self, username, currency, amount, playerObj, override)
            if ok then
                collectEconomy(username)
                return r1, r2, r3
            end
            log("Economy hook error (modifyUserAccountBalance): " .. tostring(r1))
            return r1
        end
    end

    local origSave = econ.saveUserAccountBalance
    if type(origSave) == "function" then
        econ.saveUserAccountBalance = function(self, username, balance)
            local ok, r1, r2, r3 = pcall(origSave, self, username, balance)
            if ok then
                local econInfo = collectEconomy(username)
                if econInfo and econInfo.state then
                    writeStateToFile(username, econInfo.state)
                end
                return r1, r2, r3
            end
            log("Economy hook error (saveUserAccountBalance): " .. tostring(r1))
            return r1
        end
    end

    local origMove = econ.moveMoney
    if type(origMove) == "function" then
        econ.moveMoney = function(self, playerObj, params)
            local ok, result = pcall(origMove, self, playerObj, params)
            if ok and result == true then
                if type(params) == "table" then
                    if params.reason == "wire" or params.reason == "vending" or params.reason == "withdraw" then
                        -- Deduct from Sender/Withdrawer
                        if params.fromUsername then
                            local amount = tonumber(params.fromAmount) or tonumber(params.amount)
                            if amount and amount > 0 then
                                local state = getEconomyState(params.fromUsername)
                                if state then
                                    state.earnedAccum = (state.earnedAccum or 0) - amount
                                    writeStateToFile(params.fromUsername, state)
                                    log(params.reason .. " processed: deducted " .. tostring(amount) .. " from " .. params.fromUsername .. " earnings.")
                                end
                            end
                        end
                    end
                end
            elseif not ok then
                log("Economy hook error (moveMoney): " .. tostring(result))
            end
            return result
        end
    end

    economyHooked = true
    log("Economy hooks attached.")
end

local function handleProfile(args, player)
    if type(args) ~= "table" then
        return
    end
    -- The name must come from the connection. args is sent by the player's own client, so a
    -- modified client could otherwise overwrite someone else's stats.
    local username = player and player:getUsername()
    if not username or username == "" then
        return
    end
    args.username = username

    local econInfo = collectEconomy(username)
    if econInfo and econInfo.data then
        args.economy = econInfo.data
    end

    local encoded = encodeForExport(args)
    if not encoded then
        log("Encoding failed for " .. tostring(username))
        return
    end
    local ok = writePlayerFile(username, encoded)
    if ok and econInfo and econInfo.state and econInfo.data then
        writeStateToFile(username, econInfo.state)
    end
end

if onClientCommand and onClientCommand.addListener then
    onClientCommand:addListener(function(module, command, player, args)
        if module ~= "StatsCollector" then
            return
        end
        if command == "sendProfile" then
            handleProfile(args, player)
        end
    end)
end

-- PIPEWRENCH --
if _G.Events.OnPipeWrenchBoot == nil then
    _G.triggerEvent('OnPipeWrenchBoot', false)
end
_G.Events.OnPipeWrenchBoot.Add(function(____flag____)
    if ____flag____ ~= true then
        return
    end
    getFileWriter = ____pipewrench.getFileWriter or getFileWriter
    getFileReader = ____pipewrench.getFileReader or getFileReader
end)
----------------

if Events and Events.OnServerStarted then
    Events.OnServerStarted.Add(function()
        hookEconomy()
    end)
else
    hookEconomy()
end

ensurePlayersDir()
ensureStateDir()
log("StatsCollector server ready; output folder: " .. tostring(playersDir))