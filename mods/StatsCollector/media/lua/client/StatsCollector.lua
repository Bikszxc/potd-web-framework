if not isClient() then
    return
end

local modName = "[StatsCollector] "
local ____pipewrench = require("lua_modules/@asledgehammer/pipewrench/PipeWrench")
local ____pwEvents = require("lua_modules/@asledgehammer/pipewrench-events/PipeWrench-Events")

local Perks = ____pipewrench.Perks or _G.Perks
local getCurrentUserProfileName = ____pipewrench.getCurrentUserProfileName
local getCurrentUserSteamID = ____pipewrench.getCurrentUserSteamID
local sendClientCommandPW = ____pipewrench.sendClientCommand or _G.sendClientCommand
local onPlayerDeath = ____pwEvents.onPlayerDeath
local OnGameStart = ____pwEvents.OnGameStart

local isDead = false

local function log(msg)
    print(modName .. tostring(msg))
end

local function safeCall(fn, default)
    local ok, res = pcall(fn)
    if ok and res ~= nil then
        return res
    end
    return default
end

local function collectTraits(player, desc)
    local traits = {}
    local traitSource = safeCall(function()
        if desc and desc.getTraits then
            return desc:getTraits()
        end
        if player and player.getTraits then
            return player:getTraits()
        end
        return nil
    end)
    local sizeFn = traitSource and traitSource.size
    if traitSource and type(sizeFn) == "function" then
        local count = safeCall(function()
            return traitSource:size()
        end, 0) or 0
        for i = 0, count - 1 do
            local traitVal = safeCall(function()
                return traitSource:get(i)
            end)
            if traitVal then
                local traitObj = safeCall(function()
                    if TraitFactory and TraitFactory.getTrait then
                        return TraitFactory.getTrait(traitVal)
                    end
                    return nil
                end)
                local name = traitObj and safeCall(function()
                    return traitObj:getLabel()
                end, traitVal) or traitVal
                local cost = traitObj and safeCall(function()
                    return traitObj:getCost()
                end, 0) or 0
                local descText = traitObj and safeCall(function()
                    return traitObj:getDescription()
                end, "") or ""
                table.insert(traits, {
                    type = traitVal,
                    name = name or traitVal,
                    cost = cost or 0,
                    desc = descText or ""
                })
            end
        end
    end
    return traits
end

local function collectSkills(player)
    local skills = {}
    local perksTbl = Perks
    if not perksTbl or type(perksTbl.getMaxIndex) ~= "function" or type(perksTbl.fromIndex) ~= "function" then
        return skills
    end

    local maxIndex = perksTbl.getMaxIndex()
    for i = 0, maxIndex - 1 do
        local perk = perksTbl.fromIndex(i)
        if perk then
            local level = safeCall(function()
                return player:getPerkLevel(perk)
            end, 0) or 0
            if level > 0 then
                local id = safeCall(function()
                    return perk:getId()
                end, "") or ""
                if id == "" then
                    id = safeCall(function()
                        return perk:getType():toString()
                    end, "") or ""
                end
                local name = safeCall(function()
                    return perk:getName()
                end, id) or id
                table.insert(skills, {
                    id = id,
                    name = name,
                    level = level
                })
            end
        end
    end
    return skills
end

local function collectKillTrackerCategory(player, category)
    -- Read from our own KillTracker system (keyed by username, not onlineID)
    if not KillTracker or type(KillTracker.GetKills) ~= "function" then
        return nil
    end

    local username = safeCall(function() return player:getUsername() end)
    if not username or username == "" then
        return nil
    end

    return KillTracker.GetKills(username, category)
end

local function collectAllActivityStats(player)
    if not ActivityTracker or type(ActivityTracker.GetAllStats) ~= "function" then
        return nil
    end
    local username = safeCall(function() return player:getUsername() end)
    if not username or username == "" then
        return nil
    end
    local flat = ActivityTracker.GetAllStats(username)
    if not flat then return nil end

    -- Transform flat dot-separated keys into nested tables.
    -- Flat keys like "containers_looted.kitchen.fridge" become
    -- { containers_looted = { kitchen = { fridge = N } } }
    local result = {}

    for key, value in pairs(flat) do
        -- ── fishing ──
        if key == "fish_total" then
            result.fishing = result.fishing or {}
            result.fishing.total = value
        elseif key:sub(1, 5) == "fish." then
            result.fishing = result.fishing or {}
            result.fishing[key:sub(6)] = value

        -- ── crafting ──
        elseif key == "crafted_total" then
            result.crafting = result.crafting or {}
            result.crafting.total = value
        elseif key:sub(1, 8) == "crafted." then
            result.crafting = result.crafting or {}
            result.crafting[key:sub(9)] = value

        -- ── containers_looted (3-level) ──
        elseif key == "containers_looted" then
            result.containers_looted = result.containers_looted or {}
            result.containers_looted.total = value
        elseif key:sub(1, 18) == "containers_looted." then
            result.containers_looted = result.containers_looted or {}
            local rest = key:sub(19) -- e.g. "kitchen" or "kitchen.fridge"
            local dot = rest:find("%.")
            if dot then
                -- "kitchen.fridge" → containers_looted.kitchen.fridge
                local group = rest:sub(1, dot - 1)
                local typeName = rest:sub(dot + 1)
                result.containers_looted[group] = result.containers_looted[group] or {}
                result.containers_looted[group][typeName] = value
            else
                -- "kitchen" → containers_looted.kitchen.total
                result.containers_looted[rest] = result.containers_looted[rest] or {}
                result.containers_looted[rest].total = value
            end

        -- ── crops_harvested (2-level) ──
        elseif key == "crops_harvested" then
            result.crops_harvested = result.crops_harvested or {}
            result.crops_harvested.total = value
        elseif key:sub(1, 16) == "crops_harvested." then
            result.crops_harvested = result.crops_harvested or {}
            result.crops_harvested[key:sub(17)] = value

        -- ── simple scalars (distance_travelled, mechanics_repaired, trees_chopped, etc.) ──
        else
            result[key] = value
        end
    end

    return result
end

local function collectFaction(player)
    local factionName, factionTag = "", ""
    local factionOwner = false

    local faction = safeCall(function()
        if Faction and Faction.getPlayerFaction then
            return Faction.getPlayerFaction(player)
        end
        return nil
    end)
    if faction then
        factionName = safeCall(function() return faction:getName() end, "") or ""
        factionTag = safeCall(function() return faction:getTag() end, "") or ""

        -- THE FIX:
        -- 1. Get the username outside the call to be safe.
        -- 2. Force the return to a LUA boolean using "if result then true else false"
        local username = player:getUsername()
        factionOwner = safeCall(function()
            local isOwnerJava = faction:isOwner(username)
            if isOwnerJava then return true end -- This converts Java Boolean -> Lua Boolean
            return false
        end, false)
    end
    return factionName, factionTag, factionOwner
end

local function collectSnapshot(player)
    if not player then
        return nil
    end

    local desc = safeCall(function()
        return player:getDescriptor()
    end)
    local traits = collectTraits(player, desc)
    local skills = collectSkills(player)
    local steamid64 = safeCall(function()
        return getCurrentUserSteamID()
    end, "") or ""

    local steamName = safeCall(function()
        return getCurrentUserProfileName()
    end, "") or ""
    if steamName == "" then
        steamName = safeCall(function()
            return player:getSteamUsername()
        end, "")
    end
    if steamName == "" then
        steamName = safeCall(function()
            return player:getUsername()
        end, "")
    end

    local gender = ""
    if desc and desc.isFemale then
        local female = safeCall(function()
            return desc:isFemale()
        end)
        if female ~= nil then
            gender = female and "female" or "male"
        end
    end

    local characterName = safeCall(function()
        return player:getFullName()
    end, "") or ""
    if characterName == "" then
        characterName = safeCall(function()
            return player:getDisplayName()
        end, "") or ""
    end
    if characterName == "" then
        characterName = steamName
    end

    local factionName, factionTag, factionOwner = collectFaction(player)

    local function collectFavoriteWeapon(player)
        local fav = "Barehand"
        local maxUses = 0
        local modData = safeCall(function() return player:getModData() end)
        if not modData then return fav end
        
        for k, v in pairs(modData) do
            if type(k) == "string" and k:sub(1, 4) == "Fav:" then
                local uses = tonumber(v) or 0
                if uses > maxUses then
                    maxUses = uses
                    fav = k:sub(5)
                end
            end
        end
        return fav
    end

    return {
        username = safeCall(function()
            return player:getUsername()
        end, "") or "",
        steam = {
            steamid64 = steamid64,
            steam_name = steamName
        },
        character = {
            name = characterName,
            profession = desc and safeCall(function()
                return desc:getProfession()
            end, "") or "",
            gender = gender,
            favorite_weapon = collectFavoriteWeapon(player)
        },
        kills = {
            zombies = safeCall(function()
                return player:getZombieKills()
            end, 0) or 0,
            survivors = safeCall(function() return player:getSurvivorKills() end, 0) or 0,
            bandits = safeCall(function()  return collectKillTrackerCategory(player, "bandits") end, nil),
            sprinters = safeCall(function() return collectKillTrackerCategory(player, "sprinters") end, nil),
            dogzed = safeCall(function() return collectKillTrackerCategory(player, "dogzed") end, nil),
            zombombs = safeCall(function() return collectKillTrackerCategory(player, "zombombs") end, nil),
            zombemics = safeCall(function() return collectKillTrackerCategory(player, "zombemics") end, nil),
            leaperzed = safeCall(function() return collectKillTrackerCategory(player, "leaperzed") end, nil)
        },
        faction = {
            name = factionName,
            tag = factionTag,
            isOwner = factionOwner
        },
        hours_survived = safeCall(function()
            return player:getHoursSurvived()
        end, 0) or 0,
        activity = collectAllActivityStats(player),
        traits = traits,
        skills = skills,
        export_source = "client"
    }
end

local function sendSnapshot(reason)
    local player = getPlayer()
    if not player then
        return
    end
    local snapshot = collectSnapshot(player)
    if not snapshot then
        return
    end
    if sendClientCommandPW then
        sendClientCommandPW("StatsCollector", "sendProfile", snapshot)
    else
        log("sendClientCommand missing; cannot send snapshot.")
    end
end

Events.EveryTenMinutes.Add(function()
    if isDead then
        return
    end
    sendSnapshot("every_ten_minutes")
end)

if onPlayerDeath and onPlayerDeath.addListener then
    onPlayerDeath:addListener(function(player)
        isDead = true
        sendSnapshot("death")
    end)
end

if Events.OnDisconnect then
    Events.OnDisconnect.Add(function()
        if isDead then return end
        sendSnapshot("disconnect")
    end)
end

if Events.OnSave then
    Events.OnSave.Add(function()
        if isDead then return end
        sendSnapshot("save")
    end)
end

Events.OnCreatePlayer.Add(function()
    isDead = false
end)

if OnGameStart and OnGameStart.addListener then
    OnGameStart:addListener(function()
        isDead = false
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
    Perks = ____pipewrench.Perks or Perks
    getCurrentUserProfileName = ____pipewrench.getCurrentUserProfileName or getCurrentUserProfileName
    getCurrentUserSteamID = ____pipewrench.getCurrentUserSteamID or getCurrentUserSteamID
    sendClientCommandPW = ____pipewrench.sendClientCommand or sendClientCommandPW
end)
