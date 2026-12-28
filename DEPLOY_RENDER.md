# Deploy the web app on Render

Use the repository blueprint in Render. It builds the Next.js app using Node 22 and starts it with `npm start`. Verify the dashboard, problem list and a problem workspace after deployment.

## Code execution

The companion runs programs with the permissions of the local OS user. Only run trusted code. The blueprint intentionally deploys the web app alone. Keep the companion on loopback. Public execution requires a separate isolated runner with authentication, resource limits and network restrictions.

For local use, install Node 22 and Python 3. Install a JDK and g++ for Java and C++. Run the following commands from the repository root.

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run local
```

Open [Revision Lab](http://localhost:3214) and check Settings for toolchain availability. The local command starts the app on port 3214 and the companion on port 3001. Press Ctrl+C to stop both. For development, run the web app and companion separately. Set `APP_ORIGINS` to a comma-separated list of trusted origins if you use a different port. Each allowed origin can execute code on your machine.

## Learning workflow

Open Problems and select Walkthroughs to see the 160 guided problems. Switch approaches and use the arrow keys, timeline or line numbers to step through recorded Python. The built-in solutions use their own demo inputs. Four problems use smaller demos for replay. Try this code opens a temporary copy. Edit its sample values and press Debug to record a new trace. Back to my solution discards that temporary copy.

For your own solution, select Python. Use Try with my code on a compatible example to create a temporary copy with a sample function call. Otherwise include your own function call. Tests supplies standard input. The local tracer captures up to 600 steps, 40 call levels and 20 items per collection. Java and C++ support Run only. A completed run means the program finished. Check the result against the expected output before marking a problem solved.

## Maintaining the walkthroughs

The web app reads static recordings from `public/lessons`. The production build never executes solution code. After reviewing changes to the trusted Python examples, run `node scripts/record.cjs two-sum` to regenerate one problem, or omit the slug to regenerate all recordings. This manual command runs the bundled programs under your own user account. Run `npm test` to check the recordings.
