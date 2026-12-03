# load testing (part c)

jmeter test against the eks deployment. 18 min total, 3 phases:

| phase      | time         | users                                                 |
| ---------- | ------------ | ----------------------------------------------------- |
| low        | 0 to 3 min   | 5                                                     |
| increasing | 3 to 10 min  | ramps 5 -> 40 over 4 min, then holds 40               |
| decreasing | 10 to 18 min | back to 5, runs long enough to watch it scale back in |

each user loops: login -> list videos -> load streaming home page -> wait 1s

a setup step registers the `loadtest` user first (409 is fine, means it already exists)

## files

- `loadtest.jmx` the jmeter test plan
- `monitor.ps1` records hpa + pod cpu/memory every 15s into hpa.csv and pods.csv
- `results/results.jtl` raw jmeter results
- `results/report/` jmeter html dashboard, open index.html
- `results/hpa.csv` replicas + cpu % per hpa over time
- `results/pods.csv` cpu (millicores) + memory per pod over time
- `results/part-c-results.png` replicas, cpu, response time and throughput on one chart

## running it

need jmeter 5.6.3 and java 17. on powershell the -J args have to be in quotes or it splits the hostname at the dots

check everything is back at min replicas first (auth 2, streaming 1):

    kubectl get hpa -n video-app

terminal 1:

    powershell -ExecutionPolicy Bypass -File .\monitor.ps1

terminal 2:

    kubectl get hpa -n video-app -w

terminal 3 (report folder can't already exist):

    C:\jmeter\apache-jmeter-5.6.3\bin\jmeter.bat -n -t loadtest.jmx -l results.jtl -e -o report "-Jupload=<upload lb host>" "-Jstream=<stream lb host>"

add `"-Js=10"` to run everything 10x faster as a quick smoke test

ctrl+c the monitor when jmeter finishes

## results (dec 2 run)

24,293 requests, 21 errors (0.09%)

| phase      | requests | req/s                   | avg    | p95      | errors |
| ---------- | -------- | ----------------------- | ------ | -------- | ------ |
| low        | 1,806    | 10.0                    | 159 ms | 495 ms   | 0      |
| increasing | 16,731   | 39.8 (about 47 at peak) | 387 ms | 1,500 ms | 18     |
| decreasing | 5,755    | 12.0                    | 80 ms  | 206 ms   | 3      |

req/s here is requests / phase length. the jmeter dashboard divides by the whole 18 min so its numbers look lower

## what we saw

- auth went 2 -> 5 replicas about a minute in, already during the low phase. login does bcrypt on every request so it's cpu heavy even with 5 users
- at peak auth sat at ~335% of its cpu request with all 5 pods, so max 5 was the limit. logins averaged ~1.1s at peak while list videos and stream home stayed ~200ms. we kept max low on purpose since eks costs money
- video-streaming went 1 -> 2 at ~5.5 min (cpu hit 103% vs 70% target) and back to 1 at ~15.5 min. that's the default 5 min scale down wait kicking in after load dropped at 10 min
- auth stayed at 5 during the decreasing phase because cpu was still ~70%, over the 50% target. it dropped back to 2 about 2 min after the test ended (120s scale down window)
- one auth pod was doing ~250m cpu while the new ones sat near 0 in the low phase. upload keeps its connections to auth open, and the service only load balances new connections, so new pods don't get much traffic right away

## errors

- 6 logins returned 503 after ~3s during the ramp up, when auth was maxed out. each failed login also fails the next 2 requests (no token), so that's where the 18 in the increasing phase come from. real failures = 6
- 3 stream home errors at 18:04:54, the exact moment streaming scaled 2 -> 1. the pod got killed while the load balancer was still sending it traffic

## what we'd change

- higher max replicas or a bigger cpu request for auth
- preStop sleep + graceful shutdown so scale in doesn't drop requests
- shorter lived connections from upload -> auth so new pods actually get load
