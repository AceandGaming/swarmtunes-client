import type { Component } from "svelte"
import { auth } from "@ts/state/auth.svelte.ts"

export const ContextMenuGroup = {
    Default: 0,
    Queue: 10,
    Playlist: 20,
    Edit: 30,
    Share: 40,
    Admin: 100
}

export type ContextMenuOption = {
    label: string
    icon?: Component

    group?: number

    visible?: boolean
    options?: ContextMenuOption[]

    Action?: () => void | Promise<void>
}

class MenuState {
    public visible: boolean = $state(false)
    public options: ContextMenuOption[] = $state([])
    public x = $state(0)
    public y = $state(0)
}
export const state = new MenuState()

export default class ContextMenu {
    public static Show({ options, x, y }: { options: ContextMenuOption[]; x: number; y: number }) {
        const visibleOptions = options
            .filter(o => o.visible !== false)
            .filter(o => o.group !== ContextMenuGroup.Admin || auth.admin)
            .sort((a, b) => (a.group ?? 0) - (b.group ?? 0))

        if (!visibleOptions.length) {
            state.visible = false
            return
        }

        state.visible = true
        state.options = visibleOptions
        state.x = x
        state.y = y
    }
    public static ShowWithEvent(
        event: PointerEvent | MouseEvent | TouchEvent,
        options: ContextMenuOption[]
    ) {
        const x = event instanceof MouseEvent ? event.clientX : event.changedTouches[0].clientX
        const y = event instanceof MouseEvent ? event.clientY : event.changedTouches[0].clientY

        ContextMenu.Show({ options, x, y })
    }
    public static Hide() {
        state.visible = false
    }
}
