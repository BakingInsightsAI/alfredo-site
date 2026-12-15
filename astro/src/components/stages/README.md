# The stages

One file per stage: the interactive frame a part of the product page
shows, without the words column beside it.

They were written inline in product.astro, one after another down a long
page. v26 turned four of them into the panes of a tab set and took the
other five off the page. Pulling each one into its own file is what makes
both possible: a pane can mount the same frame the long page mounted,
unchanged, and a stage that is not on the page is still here.

**Nothing here is dead code to be tidied away.** Costs, Guests, Reviews,
Pairings and Ask are off the product page and in this folder on purpose,
with their copy still in `src/data/product.yaml` and their styles still in
`v15.css`. Astro bundles what is imported, so a stage no page imports
costs the built site nothing and stays one import away from being used.

Each one renders the `.stage` block alone. To put a stage back on a page,
import it and wrap it in the two column `.ch` section with its own words:

    <section class="ch" id="costs">
      <div class="txt">
        <span class="eyebrow"><i></i>{costs.name}</span>
        <h2>{costs.heading}</h2>
        <p>{costs.body}</p>
      </div>
      <Costs />
    </section>

| File | On the product page since v26 |
| --- | --- |
| `Around.astro` | yes, the Bring more guests in tab |
| `MenuStage.astro` | yes, the Grow sales tab |
| `Discounts.astro` | yes, the Protect margins tab |
| `TrackRecord.astro` | yes, the Know what works tab |
| `WeeklyList.astro` | yes, section 2 |
| `Costs.astro` | no, kept here |
| `Guests.astro` | no, kept here |
| `Reviews.astro` | no, kept here |
| `Pairings.astro` | no, kept here |
| `Ask.astro` | no, kept here |
