<script lang="ts">
    import Toggle from "@/settings/Toggle.svelte"
    import PageShell from "@/ui/PageShell.svelte"
    import preferences, { type SettingKey } from "$lib/Preferences.svelte"
    import Head from "@/styling/Head.svelte"

    const entries = $derived(
        Object.entries(preferences.settings) as [
            SettingKey,
            (typeof preferences.settings)[SettingKey],
        ][]
    )
</script>

<Head title="Settings" />

<PageShell title="Settings">
    <ul class="stack center">
        {#each entries as [key, setting] (key)}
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
