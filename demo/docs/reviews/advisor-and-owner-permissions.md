# Advisor and owner permissions review

Reviewed [#81](https://github.com/chulkara/pe-agents/pull/81), [#82](https://github.com/chulkara/pe-agents/pull/82), and [#83](https://github.com/chulkara/pe-agents/pull/83) at heads `8e224f1`, `429e934`, and `1965bad`. The merged baseline was `d2ac710`.

| PR | Result |
|---|---|
| [#81](https://github.com/chulkara/pe-agents/pull/81#issuecomment-7539455095) | The hosted advisor workspace accepts existing memberships outside the house firm. A member can open their own firm's screens, including a remembered firm. The database still isolates the house firm's records. |
| [#82](https://github.com/chulkara/pe-agents/pull/82) | The signing function still requires the portal's verified seller. Changing the request gate manually still requires a firm member with write access. Read policies for other sellers and unrelated accounts are unchanged. No permission or privacy regression found in this change. |
| [#83](https://github.com/chulkara/pe-agents/pull/83#issuecomment-7539456028) | On an empty project, the first-firm exception is checked without a shared lock. Concurrent requests by different accounts can both qualify. The existing test verifies only sequential creation. |

The database checks ran locally with fictional accounts. The review did not query the hosted project or apply a migration there.
