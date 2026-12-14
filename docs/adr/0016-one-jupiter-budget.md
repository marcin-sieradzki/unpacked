# One Jupiter budget, keyless from the browser, Tokens v2 only

Jupiter allows keyless calls from browsers at about 0.5 a second per IP (checked for Routescope on 2026-12-14). Unpacked only calls Tokens v2, through one scheduler: one call at a time, at least 2.2 s apart, waiting for `x-ratelimit-reset` after a 429, Guide tokens' chunk first and Holdings rendered as each chunk lands. The `usdPrice` in Tokens v2 is the price; Price v3 is not used. A key was rejected: in the browser it would be public, and behind the proxy every visitor would share it.
