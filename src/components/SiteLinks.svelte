<aside class="panel">
    <ul class="cluster primary-links">
        <li>
            <a class="link" href="/stats"> stats </a>
        </li>
        <li>
            <a class="link" href="/settings"> settings </a>
        </li>
        <li>
            <a class="link" href="/account"> account </a>
        </li>

        <li>
            <a class="link" href="/archive"> archive </a>
        </li>
        <li>
            <a class="link" href="/practice"> practice </a>
        </li>
    </ul>
</aside>

<aside class="panel">
    <ul class="cluster secondary-links">
        <li>
            <a class="link" href="/howtoplay"> how to play</a>
        </li>
        <li>
            <a class="link" href="/about"> about </a>
        </li>
        <li>
            <a class="link" href="/about/words"> about the dictionary </a>
        </li>
        <li>
            <a class="link" href="/about/boards"> about the boards </a>
        </li>
        <li>
            <a class="link" href="/checker"> word checker </a>
        </li>
        <li>
            <a class="link" href="/solver"> solver </a>
        </li>
    </ul>
</aside>

<style>
    aside {
        margin-block: var(--space-4);
    }

    .primary-links {
        --cluster-justify: space-between;
        --cluster-space: var(--space-2);

        @media (width >= 40rem) {
            --cluster-justify: flex-start;
        }

        @media (width >= 48rem) {
            --cluster-space: var(--space-5);
        }
    }

    .secondary-links {
        --cluster-justify: space-between;
        --cluster-space: var(--space-4) var(--space-3);
    }
</style>
