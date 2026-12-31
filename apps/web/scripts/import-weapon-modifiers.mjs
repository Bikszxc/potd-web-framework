// Fills the wm_details table from the ModifierDefinitions.lua of the "Weapon Modifiers" mod, so that
// weapons with modifiers can be chosen as Pineapple Pass rewards.
//
//   node --env-file=.env.local scripts/import-weapon-modifiers.mjs path/to/ModifierDefinitions.lua
//
// The file belongs to that mod, so it is not included here. The parser reads the layout the mod had
// in 2025 line by line. If it finds nothing, the layout has changed.
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const file = process.argv[2]
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env
if (!file || !url || !key) {
    console.error('Usage: node --env-file=.env.local scripts/import-weapon-modifiers.mjs <ModifierDefinitions.lua>')
    process.exit(1)
}

export function parseModifiers(lua) {
    const lines = lua.split(/\r?\n/)
    const records = []

    for (const weaponType of ['Melee', 'Ranged']) {
        const start = lines.findIndex(line => line.includes(`Modifiers.${weaponType} = {`))
        if (start === -1) continue
        const end = lines.findIndex((line, index) => index > start && line.startsWith('}'))
        const block = lines.slice(start, end + 1).map(line => line.trim())

        let rarity = null
        let modIndex = 0
        let current = null

        for (let i = 0; i < block.length; i++) {
            const line = block[i]
            if (/^[a-z]+ = \{$/.test(line)) {
                rarity = line.split(' ')[0]
                modIndex = 1
            } else if (line === '{' && rarity) {
                current = { weapon_type: weaponType, rarity, mod_index: modIndex, modifier_name: '', font_color: null, stats_multipliers: {} }
            } else if (current && line.startsWith('modifierName =')) {
                // The line above often has the English name in a comment
                const comment = block[i - 1].match(/^-- modifierName = "(.*)"/)
                const code = line.match(/modifierName = (.*),/)
                current.modifier_name = comment?.[1]
                    ?? code?.[1].replace(/getText\('([^']+)'\)/g, '$1').replace(/\.\." "\.\./g, ' ')
                    ?? 'Unknown Modifier'
            } else if (current && line.startsWith('fontColor =')) {
                if (/RarityColors\.[a-z]+/.test(line)) current.font_color = [1, 1, 1]
            } else if (current && line.startsWith('statsMultipliers = {')) {
                while (++i < block.length && !block[i].startsWith('}')) {
                    const [name, value] = block[i].split('=')
                    if (value) current.stats_multipliers[name.replace(/[[\]"]/g, '').trim()] = parseFloat(value)
                }
            } else if (current && (line === '},' || line === '}')) {
                records.push(current)
                current = null
                modIndex++
            }
        }
    }
    return records
}

const records = parseModifiers(readFileSync(file, 'utf8'))
console.log(`Found ${records.length} weapon modifiers.`)
if (records.length === 0) process.exit(1)

const { error } = await createClient(url, key).from('wm_details').upsert(records, { onConflict: 'weapon_type, rarity, mod_index' })
if (error) {
    console.error('Could not save them:', error.message)
    process.exit(1)
}
console.log('Saved to wm_details.')
