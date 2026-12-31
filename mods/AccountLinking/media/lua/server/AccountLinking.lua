if not POTD then POTD = {} end
POTD.AccountLinking = {}
POTD.AccountLinking.Codes = {}
POTD.AccountLinking.Cooldowns = {}
POTD.AccountLinking.VerifiedUsers = {}

local COOLDOWN_SECONDS = 60
local CODE_LENGTH = 6
local REQUEST_LOG_FILE = "POTD_LinkRequest.txt"
local LINKED_USERS_FILE = "POTD_LinkedUsers.txt"

local function generateCode()
    local charset = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    local code = ""
    for i = 1, CODE_LENGTH do
        local rand = ZombRand(1, #charset + 1)
        code = code .. string.sub(charset, rand, rand)
    end
    return code
end

function POTD.LoadLinkedUsers()
    local file = getFileReader(LINKED_USERS_FILE, false)
    if not file then return end
    local line = file:readLine()
    while line do
        line = line:trim()
        if line ~= "" then POTD.AccountLinking.VerifiedUsers[line] = true end
        line = file:readLine()
    end
    file:close()
end

local function onPlayerConnect(player)
    if POTD.AccountLinking.VerifiedUsers[player:getUsername()] then
        player:getModData().POTD_Linked = true
        player:transmitModData()
    end
end

local function maintainLinkStatus()
    POTD.LoadLinkedUsers()
    local players = getOnlinePlayers()
    if players then
        for i=0, players:size()-1 do
            local p = players:get(i)
            if POTD.AccountLinking.VerifiedUsers[p:getUsername()] and not p:getModData().POTD_Linked then
                p:getModData().POTD_Linked = true
                p:transmitModData()
                p:Say("Account Linked Successfully!")
            end
        end
    end
end

local function onClientCommand(module, command, player, args)
    if module == "POTD" and command == "LinkAccount" then
        local username = player:getUsername()

        if player:getModData().POTD_Linked then
            sendServerCommand(player, "POTD", "LinkError", { msg = "Account is already linked." })
            return
        end

        local now = os.time()
        if POTD.AccountLinking.Cooldowns[username] then
            local lastReq = POTD.AccountLinking.Cooldowns[username]
            if (now - lastReq) < COOLDOWN_SECONDS then
                local waitTime = COOLDOWN_SECONDS - (now - lastReq)
                sendServerCommand(player, "POTD", "LinkError", { msg = "Please wait " .. waitTime .. " seconds." })
                return
            end
        end

        local code = generateCode()
        local steamID = player:getSteamID()

        POTD.AccountLinking.Codes[username] = code
        POTD.AccountLinking.Cooldowns[username] = now

        local file = getFileWriter(REQUEST_LOG_FILE, true, false)
        if file then
            local logLine = string.format("ts=%d;user=%s;steam=%s;code=%s\r\n", now, username, steamID, code)
            file:write(logLine)
            file:close()
            print("[POTD SERVER] Wrote code to file.")
        end

        -- DEBUG 2: Are we sending it back?
        print("[POTD SERVER] Sending 'ReceiveLinkCode' to " .. username)

        local args = { code = code }
        sendServerCommand(player, "POTD", "ReceiveLinkCode", args)
    end
end

POTD.LoadLinkedUsers()
Events.OnClientCommand.Add(onClientCommand)
Events.OnCreatePlayer.Add(onPlayerConnect)
Events.EveryOneMinute.Add(maintainLinkStatus)