---
"@mj-biz-apps/voting-server": minor
---

Voting Administrator and Election Inspector are granted explicit read on the four Voting catalogs (Election Types, Tally Methods, Eligibility Source Types, Voter Credential Methods). They were readable only through CodeGen's default `UI` grant, so on a host whose administrators do not hold `UI`, closing an election failed with "The election type could not be read." Metadata only; it ships in the release's metadata migration.
