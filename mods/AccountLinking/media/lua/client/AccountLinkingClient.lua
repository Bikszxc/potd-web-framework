if not POTD then POTD = {} end

-- =================================================
-- UI CLASS
-- =================================================
POTDLinkWindow = ISPanel:derive("POTDLinkWindow")

function POTDLinkWindow:initialise()
    ISPanel.initialise(self)
    self:createChildren()
    self.hasCopied = false -- Default state
end

function POTDLinkWindow:createChildren()
    -- Buttons positioned at bottom
    self.copyBtn = ISButton:new(20, self.height - 40, 100, 25, "Copy Code", self, self.onCopy)
    self.copyBtn:initialise()
    self.copyBtn:instantiate()
    self:addChild(self.copyBtn)

    self.closeBtn = ISButton:new(self.width - 120, self.height - 40, 100, 25, "Close", self, self.close)
    self.closeBtn:initialise()
    self.closeBtn:instantiate()
    self:addChild(self.closeBtn)
end

function POTDLinkWindow:prerender()
    self:drawRect(0, 0, self.width, self.height, 0.95, 0, 0, 0)
    self:drawRectBorder(0, 0, self.width, self.height, 1, 1, 1, 1)

    self:drawTextCentre("Website Account Linking", self.width / 2, 15, 1, 1, 1, 1, UIFont.Medium)
    self:drawTextCentre("Enter this code on the website:", self.width / 2, 45, 0.8, 0.8, 0.8, 1, UIFont.Small)
    self:drawTextCentre(self.code or "ERROR", self.width / 2, 75, 1, 0.8, 0, 1, UIFont.Title)

    -- DYNAMIC TEXT CHANGE
    if self.hasCopied then
        -- Green text if copied
        self:drawTextCentre("Code copied to clipboard!", self.width / 2, 110, 0, 1, 0, 1, UIFont.Small)
    else
        -- Grey text normally
        self:drawTextCentre("(Click Copy to save to clipboard)", self.width / 2, 110, 0.6, 0.6, 0.6, 1, UIFont.Small)
    end
end

function POTDLinkWindow:render()
    -- none
end

function POTDLinkWindow:onCopy()
    if Clipboard then
        Clipboard.setClipboard(self.code)
        self.hasCopied = true
    end
end

function POTDLinkWindow:close()
    self:setVisible(false)
    self:removeFromUIManager()
end

function POTDLinkWindow:new(x, y, width, height, code)
    local o = ISPanel:new(x, y, width, height)
    setmetatable(o, self)
    self.__index = self
    o.code = code
    o.moveWithMouse = true
    return o
end

-- =================================================
-- HANDLERS
-- =================================================

local function showLinkCodeUI(code)
    local width = 350
    local height = 200

    local core = getCore()
    local x = (core:getScreenWidth() / 2) - (width / 2)
    local y = (core:getScreenHeight() / 2) - (height / 2)

    local window = POTDLinkWindow:new(x, y, width, height, code)
    window:initialise()
    window:addToUIManager()
end

local function onServerCommand(module, command, args)
    if module == "POTD" then
        if command == "ReceiveLinkCode" then
            showLinkCodeUI(args.code)
        elseif command == "LinkError" then
            getPlayer():Say("Link Error: " .. tostring(args.msg))
        end
    end
end

function POTD.RequestLink()
    sendClientCommand(getPlayer(), "POTD", "LinkAccount", {})
end

local function onFillWorldObjectContextMenu(player, context, worldObjects, test)
    local playerObj = getSpecificPlayer(player)
    if not playerObj or playerObj:getModData().POTD_Linked then return end

    if playerObj == getPlayer() then
        local option = context:addOption("Link Website Account", worldObjects, function() POTD.RequestLink() end)
        local tex = getTexture("Item_Notebook")
        if tex then option.iconTexture = tex end
    end
end

Events.OnServerCommand.Add(onServerCommand)
Events.OnFillWorldObjectContextMenu.Add(onFillWorldObjectContextMenu)