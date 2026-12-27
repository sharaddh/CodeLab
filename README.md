# CodeLab — LeetCode Revision Lab

**Hosted application:** [leetcode-revision-lab.onrender.com](https://leetcode-revision-lab.onrender.com). Local execution and external metadata availability may differ from the hosted environment.

A revision workspace for LeetCode problems, with local Java and Python execution and a resilient problem metadata loader.

## Problem data sources

1. `https://leetcode.com/api/problems/all/` for the full problem metadata list.
2. GitHub rich JSON as fallback.
3. LeetCode GraphQL as a final metadata fallback.

It then filters to problem IDs **1–1000**.

## Start

```bash
npm install
npm start
```

Open:

http://localhost:3000

## Verify

Open:

http://localhost:3000/api/problems?max=1000

It must return an array with problem records, not `[]`.

If the API shows problems but opening a problem has limited details, the metadata source worked but the rich LeetCode detail request was blocked by the network. The app still shows the problem title/ID and can link to the original LeetCode page.

Java compile/run and Python compile/run remain local through Node.
