"use server"

import { GameDig } from 'gamedig'
import { siteConfig } from '@/lib/site-config'

export async function getServerStatus() {
    if (!siteConfig.mainNode) {
        return { success: false, error: 'No game server is configured' }
    }

    try {
        const state = await GameDig.query({
            type: 'projectzomboid',
            host: siteConfig.mainNode.ip,
            port: siteConfig.gamePort
        })

        return {
            success: true,
            data: {
                name: state.name,
                map: state.map,
                password: state.password,
                numplayers: state.players.length,
                maxplayers: state.maxplayers,
                ping: state.ping,
                connect: `${state.connect}`,
                players: state.players.map((p: any) => p.name)
            }
        }
    } catch (error) {
        console.error('Gamedig Query Error:', error)
        return {
            success: false,
            error: 'Server is offline or unreachable'
        }
    }
}
