if isClient() then return end

-- 1. SETUP NAMESPACE
if not POTD then POTD = {} end
POTD.ItemProcessor = {}
POTD.ItemProcessor.IncomingFile = "tebex_incoming.txt"
POTD.ItemProcessor.Timer = 0
POTD.ItemProcessor.ModDataID = "POTD_ItemProcessor_Inbox"

-- 2. HELPERS: Mod Loaders
function POTD.ItemProcessor.GetRoleMod()
    local status, mod = pcall(require, "RoleDisplaySystem/Server")
    if status and type(mod) == "table" and mod.LoadRoles then return mod end
    return nil
end

function POTD.ItemProcessor.GetEconomyMod()
    -- Direct access (Clean style matching your reference)
    local econ = BTSE and BTSE.Commands and BTSE.Commands.Economy

    -- Strict type checking to prevent crashes
    if type(econ) ~= "table" or type(econ.modifyUserAccountBalance) ~= "function" then
        print("[POTD ITEMPROCESSOR] Error: BTSE Economy functions missing.")
        return nil
    end

    return econ
end

-- 3. UTILITY FUNCTIONS
function POTD.ItemProcessor.Split(inputstr, sep)
    if sep == nil then sep = "%s" end
    inputstr = tostring(inputstr)
    local t = {}
    for str in string.gmatch(inputstr, "([^"..sep.."]+)") do
        table.insert(t, str)
    end
    return t
end

function POTD.ItemProcessor.GetPlayer(username)
    if not getOnlinePlayers then return nil end
    local players = getOnlinePlayers()
    if not players then return nil end
    for i=0, players:size()-1 do
        local p = players:get(i)
        if p and p:getUsername() == username then return p end
    end
    return nil
end

-- 4. INBOX SYSTEM (Modern ModData)
function POTD.ItemProcessor.GetInboxData()
    return ModData.getOrCreate(POTD.ItemProcessor.ModDataID)
end

function POTD.ItemProcessor.AddToInbox(username, itemData)
    local inbox = POTD.ItemProcessor.GetInboxData()
    if not inbox[username] then inbox[username] = {} end
    table.insert(inbox[username], itemData)
    print("[POTD ITEMPROCESSOR] Stored offline item for " .. username)
end

function POTD.ItemProcessor.ProcessInbox()
    local inbox = POTD.ItemProcessor.GetInboxData()
    for username, items in pairs(inbox) do
        local player = POTD.ItemProcessor.GetPlayer(username)
        if player and #items > 0 then
            print("[POTD ITEMPROCESSOR] Delivering pending items to: " .. username)
            for _, itemStr in ipairs(items) do
                -- Check if this is a weapon modifier entry
                if string.sub(itemStr, 1, 4) == "WPN:" then
                    local weaponData = string.sub(itemStr, 5)
                    local parts = POTD.ItemProcessor.Split(weaponData, ",")
                    local args = {
                        itemId = parts[1],
                        weaponType = parts[2],
                        rarity = parts[3],
                        modifierIndex = tonumber(parts[4]) or 1,
                    }
                    sendServerCommand(player, "POTD_ItemProcessor", "ReceiveModifiedWeapon", args)
                else
                    local parts = POTD.ItemProcessor.Split(itemStr, ",")
                    local itemType = parts[1]
                    local count = tonumber(parts[2]) or 1
                    local args = { itemType = itemType, count = count }
                    sendServerCommand(player, "POTD_ItemProcessor", "ReceiveItem", args)
                end
            end
            inbox[username] = nil
            print("[POTD ITEMPROCESSOR] Cleared inbox for " .. username)
        end
    end
end

-- 5. CORE LOGIC: ROLES
function POTD.ItemProcessor.ProcessRole(username, roleName)
    local rdsServer = POTD.ItemProcessor.GetRoleMod()
    if not rdsServer then print("[POTD ITEMPROCESSOR] Error: RoleDisplaySystem missing."); return end

    local roles = rdsServer.LoadRoles()
    local targetRole = nil
    for _, r in pairs(roles) do
        if r.name == roleName then targetRole = r break end
    end

    if targetRole then
        if not targetRole.players then targetRole.players = {} end
        local exists = false
        for _, p in ipairs(targetRole.players) do
            if p == username then exists = true break end
        end

        if not exists then
            table.insert(targetRole.players, username)
            rdsServer.SaveRoles(roles)
            rdsServer.PushRolesToAll(roles)
            print("[POTD ITEMPROCESSOR] Role " .. roleName .. " added to " .. username)
            local p = POTD.ItemProcessor.GetPlayer(username)
            if p then p:setHaloNote("Rank Up: " .. roleName, 0, 255, 0, 300) end
        else
            print("[POTD ITEMPROCESSOR] Info: " .. username .. " has role " .. roleName)
        end
    else
        print("[POTD ITEMPROCESSOR] Error: Role not found -> " .. tostring(roleName))
    end
end

-- 6. CORE LOGIC: ITEMS
function POTD.ItemProcessor.ProcessItem(username, itemData)
    local parts = POTD.ItemProcessor.Split(itemData, ",")
    local itemType = parts[1]
    local count = tonumber(parts[2]) or 1
    local player = POTD.ItemProcessor.GetPlayer(username)

    if player then
        local args = { itemType = itemType, count = count }
        sendServerCommand(player, "POTD_ItemProcessor", "ReceiveItem", args)
        print("[POTD ITEMPROCESSOR] Sent item command to: " .. username)
    else
        POTD.ItemProcessor.AddToInbox(username, itemData)
    end
end

-- 6b. CORE LOGIC: WEAPONS (with Weapon Modifiers)
function POTD.ItemProcessor.ProcessWeapon(username, weaponData)
    local parts = POTD.ItemProcessor.Split(weaponData, ",")
    local itemId = parts[1]              -- e.g. "Base.Axe"
    local weaponType = parts[2]          -- "Melee" or "Ranged"
    local rarity = parts[3]              -- e.g. "legendary"
    local modifierIndex = tonumber(parts[4]) or 1

    if not itemId or not weaponType or not rarity then
        print("[POTD ITEMPROCESSOR] Error: Invalid WEAPON data -> " .. tostring(weaponData))
        return
    end

    local player = POTD.ItemProcessor.GetPlayer(username)

    if player then
        local args = {
            itemId = itemId,
            weaponType = weaponType,
            rarity = rarity,
            modifierIndex = modifierIndex,
        }
        sendServerCommand(player, "POTD_ItemProcessor", "ReceiveModifiedWeapon", args)
        print("[POTD ITEMPROCESSOR] Sent modified weapon to: " .. username .. " (" .. itemId .. ", " .. rarity .. " #" .. modifierIndex .. ")")
    else
        -- Store as WEAPON type for offline delivery
        POTD.ItemProcessor.AddToInbox(username, "WPN:" .. weaponData)
    end
end

-- 7. CORE LOGIC: MONEY
function POTD.ItemProcessor.ProcessMoney(username, moneyData)
    -- Parse Data: "5000" or "cash,5000"
    local parts = POTD.ItemProcessor.Split(moneyData, ",")
    local currency = "primary"
    local amount = 0

    if #parts == 1 then
        amount = tonumber(parts[1]) or 0
    else
        currency = parts[1]
        amount = tonumber(parts[2]) or 0
    end

    local economy = POTD.ItemProcessor.GetEconomyMod()
    if not economy then return end

    -- Call BTSE Function: modifyUserAccountBalance(username, currency, amount, playerObj, override)
    -- We pass 'true' for override to force the transaction
    local success = economy:modifyUserAccountBalance(username, currency, amount, nil, true)

    if success == true then
        print("[POTD ITEMPROCESSOR] Added " .. amount .. " pineapple coins -> " .. currency .. " to " .. username)

        local p = POTD.ItemProcessor.GetPlayer(username)
        if p then p:setHaloNote("Received $" .. amount, 0, 255, 0, 300) end
    else
        print("[POTD ITEMPROCESSOR] Economy Error for " .. username)
    end
end

-- 8. PROCESS QUEUE
function POTD.ItemProcessor.ProcessQueue()
    local file = getFileReader(POTD.ItemProcessor.IncomingFile, false)
    if not file then return end

    local lines = {}
    local line = file:readLine()
    while line do
        line = line:trim()
        if line ~= "" then table.insert(lines, line) end
        line = file:readLine()
    end
    file:close()

    if #lines == 0 then return end

    local writer = getFileWriter(POTD.ItemProcessor.IncomingFile, true, false)
    if writer then writer:close() end

    for _, rawLine in ipairs(lines) do
        local parts = POTD.ItemProcessor.Split(rawLine, "|")
        if #parts >= 3 then
            local type = parts[1]
            local user = parts[2]
            local data = parts[3]

            if type == "ROLE" then POTD.ItemProcessor.ProcessRole(user, data)
            elseif type == "ITEM" then POTD.ItemProcessor.ProcessItem(user, data)
            elseif type == "MONEY" then POTD.ItemProcessor.ProcessMoney(user, data)
            elseif type == "WEAPON" then POTD.ItemProcessor.ProcessWeapon(user, data)
            end
        end
    end
end

-- 9. TIMER LOOP
function POTD.ItemProcessor.OnTick()
    if POTD.ItemProcessor.Timer > 0 then
        POTD.ItemProcessor.Timer = POTD.ItemProcessor.Timer - 1
    else
        POTD.ItemProcessor.Timer = 300
        POTD.ItemProcessor.ProcessQueue()
        POTD.ItemProcessor.ProcessInbox()
    end
end

Events.OnTick.Add(POTD.ItemProcessor.OnTick)
print("[POTD ITEMPROCESSOR] Bridge Loaded Successfully.")
