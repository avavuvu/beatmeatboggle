import { error } from "@sveltejs/kit"
import { findPuzzleByParam } from "$lib/puzzle/puzzles"
import type { PageLoad } from "./$types"

export const load: PageLoad = ({ params }) => {
    const found = findPuzzleByParam(params.id)
    if (!found) {
        error(404, "Puzzle not found")
    }

    return found
}
