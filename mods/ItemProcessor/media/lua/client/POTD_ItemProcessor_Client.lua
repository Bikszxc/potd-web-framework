if isServer() then return end

-- 1. SETUP NAMESPACE (Safe & Consistent)
if not POTD then POTD = {} end
if not POTD.ItemProcessor then POTD.ItemProcessor = {} end
POTD.ItemProcessor.Client = {}

-- 2. COMMAND LISTENER
function POTD.ItemProcessor.Client.OnServerCommand(module, command, args)
    if module ~= "POTD_ItemProcessor" then return end

    if command == "ReceiveItem" then
        local player = getPlayer()
        if not player then return end

        local itemType = args.itemType -- e.g. "Base.Axe"
        local count = args.count or 1  -- e.g. 5
        local inventory = player:getInventory()
        local receivedCount = 0

        for i = 1, count do
            -- Create item locally
            local item = InventoryItemFactory.CreateItem(itemType)

            if item then
                -- Check Capacity
                if inventory:hasRoomFor(player, item) then
                    inventory:AddItem(item)
                else
                    -- Drop to floor if full
                    player:getCurrentSquare():AddWorldInventoryItem(item, 0.0, 0.0, 0.0)
                    player:Say("Bag full! Dropped " .. item:getName())
                    player:playSound("ItemDroppedSound")
                end
                receivedCount = receivedCount + 1
            else
                print("[POTD ITEMPROCESSOR CLIENT] Error: Invalid item type -> " .. tostring(itemType))
            end
        end

        -- Visual & Audio Feedback
        if receivedCount > 0 then
            player:playSound("ItemReceivedSound")
            player:setHaloNote("Received " .. receivedCount .. " items!", 0, 255, 0, 300)
        end

    elseif command == "ReceiveModifiedWeapon" then
        local player = getPlayer()
        if not player then return end

        local itemId = args.itemId
        local weaponType = args.weaponType       -- "Melee" or "Ranged"
        local rarity = args.rarity               -- e.g. "legendary"
        local modifierIndex = args.modifierIndex  -- 1-based index

        -- Create the base item
        local item = InventoryItemFactory.CreateItem(itemId)
        if not item then
            print("[POTD ITEMPROCESSOR CLIENT] Error: Invalid weapon ID -> " .. tostring(itemId))
            return
        end

        -- Get the modifier from the global Modifiers table (provided by any Weapon Modifiers pack)
        local modifier = nil
        if Modifiers and Modifiers[weaponType] and Modifiers[weaponType][rarity] then
            local modList = Modifiers[weaponType][rarity]
            if modifierIndex >= 1 and modifierIndex <= #modList then
                modifier = modList[modifierIndex]
            end
        end

        if modifier then
            -- Apply modifier to ModData
            item:getModData().modifier = modifier
            item:getModData().modifierChecked = true

            -- Use the framework's stat application function
            if WeaponModifiersManager and WeaponModifiersManager.applyModifierStatsToItem then
                WeaponModifiersManager.applyModifierStatsToItem(item, modifier)
            end
        else
            print("[POTD ITEMPROCESSOR CLIENT] Warning: No modifier found for " .. tostring(weaponType) .. "/" .. tostring(rarity) .. " #" .. tostring(modifierIndex))
        end

        -- Set condition to max
        item:setCondition(item:getConditionMax())

        -- Add to inventory or drop
        local inventory = player:getInventory()
        if inventory:hasRoomFor(player, item) then
            inventory:AddItem(item)
        else
            player:getCurrentSquare():AddWorldInventoryItem(item, 0.0, 0.0, 0.0)
            player:Say("Bag full! Dropped " .. item:getName())
            player:playSound("ItemDroppedSound")
        end

        -- Feedback
        player:playSound("ItemReceivedSound")
        local label = item:getName()
        if modifier and modifier.name then
            label = modifier.name .. " " .. label
        end
        player:setHaloNote("Received: " .. label, 0, 255, 0, 300)
        print("[POTD ITEMPROCESSOR CLIENT] Received modified weapon: " .. label)

    elseif command == "ValidateInventory" then
        -- Server asks us to check if we have room for an item
        local player = getPlayer()
        if not player then return end

        local itemId = args.item_id
        local count = args.count or 1
        local requestId = args.request_id
        local hasRoom = true

        for i = 1, count do
            local testItem = InventoryItemFactory.CreateItem(itemId)
            if testItem then
                if not player:getInventory():hasRoomFor(player, testItem) then
                    hasRoom = false
                    break
                end
            else
                hasRoom = false
                break
            end
        end

        -- Send result back to server
        sendClientCommand("POTD_ItemProcessor", "ValidateInventoryResponse", {
            request_id = requestId,
            has_room = hasRoom,
        })
        print("[POTD ITEMPROCESSOR CLIENT] Inventory validation: " .. tostring(hasRoom))
    end
end

-- 3. REGISTER EVENT
Events.OnServerCommand.Add(POTD.ItemProcessor.Client.OnServerCommand)

print("[POTD ITEMPROCESSOR] Client Listener Loaded.")
