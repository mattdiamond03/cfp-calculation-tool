<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Use the Cloud-generated clients and registered bearer middleware for Cloud access; this preserves managed credentials and authenticated calls.
- Keep All-E UI, formulas and PDF generation in src/all-e, separate from src/calculator; this prevents All-E changes from affecting the existing hybrid model.
