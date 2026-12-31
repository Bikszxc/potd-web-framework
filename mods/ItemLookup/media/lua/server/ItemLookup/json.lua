-- ============================================================
-- json.lua — Minimal JSON encoder for PZ Lua (encode only)
-- No dependencies. Handles strings, numbers, booleans, nil, tables.
-- ============================================================

local json = {}

local function escapeString(s)
    s = s:gsub('\\', '\\\\')
    s = s:gsub('"', '\\"')
    s = s:gsub('\n', '\\n')
    s = s:gsub('\r', '\\r')
    s = s:gsub('\t', '\\t')
    return '"' .. s .. '"'
end

local function isArray(t)
    local i = 0
    for _ in pairs(t) do
        i = i + 1
        if t[i] == nil then return false end
    end
    return true
end

local encode -- forward declaration

encode = function(val)
    local valType = type(val)

    if val == nil then
        return "null"
    elseif valType == "boolean" then
        return val and "true" or "false"
    elseif valType == "number" then
        return tostring(val)
    elseif valType == "string" then
        return escapeString(val)
    elseif valType == "table" then
        if isArray(val) then
            local parts = {}
            for i = 1, #val do
                parts[i] = encode(val[i])
            end
            return "[" .. table.concat(parts, ",") .. "]"
        else
            local parts = {}
            for k, v in pairs(val) do
                table.insert(parts, escapeString(tostring(k)) .. ":" .. encode(v))
            end
            return "{" .. table.concat(parts, ",") .. "}"
        end
    end

    return "null"
end

json.encode = encode
return json
