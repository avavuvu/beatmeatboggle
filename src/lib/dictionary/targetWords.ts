export const targetWords = new Set<string>()

export const initTargetWords = (text: string) => {
    targetWords.clear()

    for (const line of text.split(/\r?\n/)) {
        const word = line.trim()
        if (word) {
            targetWords.add(word)
        }
    }
}
