if isClient() then return end

-- ============================================================
-- POTD Player Validator (Server Side) — BATCH MODE
-- Processes multiple validation requests simultaneously.
--
-- Flow:
--   1. Bridge writes request.json with JSON array of requests
--   2. Server reads all, does online+item checks immediately
--   3. For players who pass, forwards ValidateInventory to client
--   4. Collects client responses (with timeout)
--   5. Writes response.json with all results at once
-- ============================================================

if not POTD then POTD = {} end
POTD.PlayerValidator = {}
POTD.PlayerValidator.Timer = 0
POTD.PlayerValidator.CHECK_INTERVAL = 60     -- ticks between file checks (~1s)
POTD.PlayerValidator.TIMEOUT_TICKS = 300     -- ~5 seconds timeout for client responses

-- Batch state
POTD.PlayerValidator.Results = {}            -- accumulated results (both immediate fails + client responses)
POTD.PlayerValidator.PendingCount = 0        -- how many client responses we're still waiting for
POTD.PlayerValidator.TimeoutTimer = 0        -- countdown for client response timeout
POTD.PlayerValidator.PendingIds = {}         -- map of request_id -> true, for tracking pending client responses
POTD.PlayerValidator.IsBatchActive = false   -- are we currently processing a batch?

-- File paths
POTD.PlayerValidator.REQUEST_FILE = "PlayerValidator" .. getFileSeparator() .. "request.json"
POTD.PlayerValidator.RESPONSE_FILE = "PlayerValidator" .. getFileSeparator() .. "response.json"

-- ============================================================
-- HELPERS
-- ============================================================

function POTD.PlayerValidator.GetPlayer(username)
    if not getOnlinePlayers then return nil end
    local players = getOnlinePlayers()
    if not players then return nil end
    for i = 0, players:size() - 1 do
        local p = players:get(i)
        if p and p:getUsername() == username then return p end
    end
    return nil
end

--- Parse a JSON array of flat objects from a string
--- Returns a lua table (array of tables)
--- NOTE: Lua patterns do NOT support | for alternation,
---       so we use separate gmatch passes for each value type.
function POTD.PlayerValidator.ParseJSONArray(str)
    if not str or str == "" then return nil end

    local results = {}
    -- Match each {...} object in the array
    for objStr in str:gmatch("{([^}]+)}") do
        local obj = {}

        -- Pass 1: String values — "key":"value"
        for key, value in objStr:gmatch('"([^"]+)"%s*:%s*"([^"]*)"') do
            obj[key] = value
        end

        -- Pass 2: Number values — "key":123 or "key":-1.5
        for key, value in objStr:gmatch('"([^"]+)"%s*:%s*(%-?%d+%.?%d*)') do
            if obj[key] == nil then
                obj[key] = tonumber(value)
            end
        end

        -- Pass 3: Boolean true — "key":true
        for key in objStr:gmatch('"([^"]+)"%s*:%s*true') do
            if obj[key] == nil then obj[key] = true end
        end

        -- Pass 4: Boolean false — "key":false
        for key in objStr:gmatch('"([^"]+)"%s*:%s*false') do
            if obj[key] == nil then obj[key] = false end
        end

        table.insert(results, obj)
    end

    return #results > 0 and results or nil
end

--- Build a JSON string for a single flat object
function POTD.PlayerValidator.ObjectToJSON(obj)
    local parts = {}
    for key, value in pairs(obj) do
        if type(value) == "string" then
            table.insert(parts, '"' .. key .. '":"' .. value .. '"')
        elseif type(value) == "number" then
            table.insert(parts, '"' .. key .. '":' .. tostring(value))
        elseif type(value) == "boolean" then
            table.insert(parts, '"' .. key .. '":' .. tostring(value))
        end
    end
    return "{" .. table.concat(parts, ",") .. "}"
end

--- Write the final response array to file
function POTD.PlayerValidator.WriteAllResponses()
    local file = getFileWriter(POTD.PlayerValidator.RESPONSE_FILE, true, false)
    if not file then
        print("[POTD VALIDATOR] Error: Could not open response file for writing")
        return
    end

    local jsonParts = {}
    for _, result in ipairs(POTD.PlayerValidator.Results) do
        table.insert(jsonParts, POTD.PlayerValidator.ObjectToJSON(result))
    end

    file:write("[" .. table.concat(jsonParts, ",") .. "]")
    file:close()

    print("[POTD VALIDATOR] Wrote " .. #POTD.PlayerValidator.Results .. " results to response file")

    -- Reset batch state
    POTD.PlayerValidator.Results = {}
    POTD.PlayerValidator.PendingCount = 0
    POTD.PlayerValidator.PendingIds = {}
    POTD.PlayerValidator.TimeoutTimer = 0
    POTD.PlayerValidator.IsBatchActive = false
end

-- ============================================================
-- CORE: Process a batch of requests
-- ============================================================

function POTD.PlayerValidator.ProcessBatch()
    -- Don't start a new batch while one is active
    if POTD.PlayerValidator.IsBatchActive then return end

    local file = getFileReader(POTD.PlayerValidator.REQUEST_FILE, false)
    if not file then return end

    local content = ""
    local line = file:readLine()
    while line do
        content = content .. line
        line = file:readLine()
    end
    file:close()

    if content == "" then return end

    -- Clear request file immediately
    local clearFile = getFileWriter(POTD.PlayerValidator.REQUEST_FILE, true, false)
    if clearFile then clearFile:close() end

    -- Parse batch
    local requests = POTD.PlayerValidator.ParseJSONArray(content)
    if not requests or #requests == 0 then
        print("[POTD VALIDATOR] Error: Could not parse request batch")
        return
    end

    print("[POTD VALIDATOR] Processing batch of " .. #requests .. " requests")

    -- Start batch
    POTD.PlayerValidator.IsBatchActive = true
    POTD.PlayerValidator.Results = {}
    POTD.PlayerValidator.PendingCount = 0
    POTD.PlayerValidator.PendingIds = {}

    for _, request in ipairs(requests) do
        local requestId = request.request_id
        local username = request.username
        local itemId = request.item_id
        local count = tonumber(request.count) or 1

        if not requestId or not username or not itemId then
            table.insert(POTD.PlayerValidator.Results, {
                request_id = requestId or "unknown",
                valid = false,
                error = "INVALID_REQUEST",
            })
        else
            -- CHECK 1: Is the player online?
            local player = POTD.PlayerValidator.GetPlayer(username)
            if not player then
                print("[POTD VALIDATOR] FAIL: " .. username .. " -> PLAYER_OFFLINE")
                table.insert(POTD.PlayerValidator.Results, {
                    request_id = requestId,
                    valid = false,
                    error = "PLAYER_OFFLINE",
                })
            else
                -- CHECK 2: Does the item exist?
                local testItem = InventoryItemFactory.CreateItem(itemId)
                if not testItem then
                    print("[POTD VALIDATOR] FAIL: " .. itemId .. " -> INVALID_ITEM")
                    table.insert(POTD.PlayerValidator.Results, {
                        request_id = requestId,
                        valid = false,
                        error = "INVALID_ITEM",
                    })
                else
                    -- Forward to client for inventory check
                    POTD.PlayerValidator.PendingCount = POTD.PlayerValidator.PendingCount + 1
                    POTD.PlayerValidator.PendingIds[requestId] = true

                    sendServerCommand(player, "POTD_ItemProcessor", "ValidateInventory", {
                        request_id = requestId,
                        item_id = itemId,
                        count = count,
                    })
                    print("[POTD VALIDATOR] Forwarded to client: " .. username .. " / " .. itemId)
                end
            end
        end
    end

    -- If no client responses needed, write immediately
    if POTD.PlayerValidator.PendingCount == 0 then
        POTD.PlayerValidator.WriteAllResponses()
    else
        -- Start timeout countdown
        POTD.PlayerValidator.TimeoutTimer = POTD.PlayerValidator.TIMEOUT_TICKS
        print("[POTD VALIDATOR] Waiting for " .. POTD.PlayerValidator.PendingCount .. " client responses (timeout: ~5s)")
    end
end

-- ============================================================
-- CLIENT RESPONSE HANDLER
-- ============================================================

function POTD.PlayerValidator.OnClientCommand(module, command, player, args)
    if module ~= "POTD_ItemProcessor" then return end
    if command ~= "ValidateInventoryResponse" then return end
    if not POTD.PlayerValidator.IsBatchActive then return end

    local requestId = args.request_id
    if not requestId or not POTD.PlayerValidator.PendingIds[requestId] then
        print("[POTD VALIDATOR] Warning: Unexpected client response for " .. tostring(requestId))
        return
    end

    -- Record result
    if args.has_room then
        table.insert(POTD.PlayerValidator.Results, {
            request_id = requestId,
            valid = true,
            error = "NONE",
        })
        print("[POTD VALIDATOR] PASS: " .. requestId)
    else
        table.insert(POTD.PlayerValidator.Results, {
            request_id = requestId,
            valid = false,
            error = "INVENTORY_FULL",
        })
        print("[POTD VALIDATOR] FAIL: " .. requestId .. " -> INVENTORY_FULL")
    end

    POTD.PlayerValidator.PendingIds[requestId] = nil
    POTD.PlayerValidator.PendingCount = POTD.PlayerValidator.PendingCount - 1

    -- All responses received — write immediately
    if POTD.PlayerValidator.PendingCount <= 0 then
        print("[POTD VALIDATOR] All client responses received")
        POTD.PlayerValidator.WriteAllResponses()
    end
end

Events.OnClientCommand.Add(POTD.PlayerValidator.OnClientCommand)

-- ============================================================
-- TIMER LOOP (file check + timeout)
-- ============================================================

function POTD.PlayerValidator.OnTick()
    -- Timeout check for pending client responses
    if POTD.PlayerValidator.IsBatchActive and POTD.PlayerValidator.PendingCount > 0 then
        POTD.PlayerValidator.TimeoutTimer = POTD.PlayerValidator.TimeoutTimer - 1
        if POTD.PlayerValidator.TimeoutTimer <= 0 then
            -- Timeout: mark remaining pending as CLIENT_TIMEOUT
            print("[POTD VALIDATOR] TIMEOUT: " .. POTD.PlayerValidator.PendingCount .. " client(s) did not respond")
            for requestId, _ in pairs(POTD.PlayerValidator.PendingIds) do
                table.insert(POTD.PlayerValidator.Results, {
                    request_id = requestId,
                    valid = false,
                    error = "CLIENT_TIMEOUT",
                })
            end
            POTD.PlayerValidator.WriteAllResponses()
        end
        return -- don't process new requests while batch is active
    end

    -- Normal file poll
    if POTD.PlayerValidator.Timer > 0 then
        POTD.PlayerValidator.Timer = POTD.PlayerValidator.Timer - 1
    else
        POTD.PlayerValidator.Timer = POTD.PlayerValidator.CHECK_INTERVAL
        POTD.PlayerValidator.ProcessBatch()
    end
end

Events.OnTick.Add(POTD.PlayerValidator.OnTick)
print("[POTD VALIDATOR] Player Validator (Batch Mode) Loaded Successfully.")
