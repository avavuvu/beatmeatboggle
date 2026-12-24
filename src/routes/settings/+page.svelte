<script lang="ts">
    import DifficultySlider from "@/settings/DifficultySlider.svelte"
    import Toggle from "@/settings/Toggle.svelte"
    import PageShell from "@/ui/PageShell.svelte"
    import preferences from "$lib/Preferences.svelte"
    import Head from "@/styling/Head.svelte"

    const TOGGLE_KEYS = ["extraTime", "darkMode"] as const
</script>

<Head title="Settings" />

<PageShell title="Settings">
    <ul class="stack center">
        <li>
            <DifficultySlider
                value={preferences.difficulty}
                onchange={(level) => (preferences.difficulty = level)}
            />
        </li>
        {#each TOGGLE_KEYS as key (key)}
            {@const setting = preferences.settings[key]}
            <li>
                <Toggle
                    heading={setting.heading}
                    optionOff={setting.optionOff}
                    optionOn={setting.optionOn}
                    description={setting.description}
                    bind:checked={preferences.settings[key].value}
                />
            </li>
        {/each}
    </ul>
</PageShell>

<style>
    ul {
        --stack-space: var(--space-6);
    }
</style>
