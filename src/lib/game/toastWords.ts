type ToastWords = readonly [string, ...Array<string>]

type ToastTier = {
    readonly minimumLength: number
    readonly words: ToastWords
}

export const TOAST_TIERS: readonly [ToastTier, ...Array<ToastTier>] = [
    { minimumLength: 3, words: ["Wow", "Yup", "Good", "Nice", "Cool", "Okay"] },
    { minimumLength: 6, words: ["Sick", "Bang", "Wowza", "Hot", "Hello", "Yes", "Right", "All right"] },
    { minimumLength: 7, words: ["Awesome", "Bang Bang", "Epic", "Wowee", "Yessir", "For Sure", "Neat", "Super", "Okaaay", "Great"] },
    { minimumLength: 8, words: ["Holy Moly", "Holy Cow", "Yo", "Holy", "Absolutely", "Yeehaw", "Boo-ya", "Woo", "Great"] },
    { minimumLength: 10, words: ["What the?", "WOW", "Jeez", "Strewth", "Sheesh", "Huh?", "Have it", "OMG", "Get in"] },
]

export const pickToastWord = (word: string, random: () => number = Math.random) => {
    const { words } =
        TOAST_TIERS.findLast(({ minimumLength }) => word.length >= minimumLength) ?? TOAST_TIERS[0]

    return words[Math.floor(random() * words.length)]
}
