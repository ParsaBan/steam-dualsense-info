local logger     = require("logger")
local millennium = require("millennium")
local http       = require("http")

local UA = "steam-dualsense-info (+https://github.com/ParsaBan/steam-dualsense-info)"
local PCGW = "https://www.pcgamingwiki.com"
local MAX_BODY = 2 * 1024 * 1024

local function urlencode(s)
    return (s:gsub("[^%w%-_%.~]", function(c) return string.format("%%%02X", string.byte(c)) end))
end

local function header(headers, name)
    for k, v in pairs(headers or {}) do
        if k:lower() == name then return v end
    end
end

---@ffi
--- Returns the PCGamingWiki parse API response (JSON text) for a Steam app,
--- "" when the wiki has no page, or "error:<message>" on failure.
---@param appid string
---@return string
function fetch_pcgw(appid)
    if not tostring(appid):match("^%d+$") then return "error:bad appid" end

    local lookup, err = http.get(PCGW .. "/api/appid.php?appid=" .. appid,
        { follow_redirects = false, user_agent = UA, timeout = 15 })
    if not lookup then return "error:" .. tostring(err) end

    local location = header(lookup.headers, "location")
    if lookup.status < 300 or lookup.status >= 400 or not location then return "" end

    local title = location:match("/wiki/([^?#]+)")
    if not title then return "" end

    local url = PCGW .. "/w/api.php?action=parse&format=json&formatversion=2&prop=wikitext&redirects=1&page="
        .. urlencode(title:gsub("%%(%x%x)", function(h) return string.char(tonumber(h, 16)) end))
    local res, err2 = http.get(url, { follow_redirects = false, user_agent = UA, timeout = 15 })
    if not res then return "error:" .. tostring(err2) end
    if res.status ~= 200 then return "error:HTTP " .. res.status end
    if #res.body > MAX_BODY then return "error:response too large" end
    return res.body
end

local function on_load()
    logger:info("DualSense Info loaded")
    millennium.ready()
end

return {
    on_load = on_load,
}
