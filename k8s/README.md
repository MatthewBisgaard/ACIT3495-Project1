# Kubernetes deployment (EKS)

Deploys the app to our EKS cluster `fenslaw-colis-brate` (us-west-2, Auto Mode).
Everything goes in the `video-app` namespace.

## Files

| File                    | What it is                                                           |
| ----------------------- | -------------------------------------------------------------------- |
| 00-namespace.yaml       | `video-app` namespace                                                |
| 00-storageclass.yaml    | default gp3 EBS storage class for Auto Mode                          |
| 01-mysql.yaml           | MySQL StatefulSet + headless service, 5Gi EBS volume                 |
| 02-db-push-job.yaml     | one-off Job that runs `prisma db push` to create the tables          |
| 03-auth.yaml            | auth Deployment (2 replicas) + ClusterIP service                     |
| 04-storage.yaml         | storage Deployment (1 replica) + 10Gi EBS volume + ClusterIP service |
| 05-video-upload.yaml    | upload app (2 replicas) + public LoadBalancer                        |
| 06-video-streaming.yaml | streaming app (2 replicas) + public LoadBalancer                     |

Only the two web apps are public. auth, storage and mysql are ClusterIP so they
can only be reached inside the cluster.

## Images

Built for both amd64 and arm64 since Auto Mode can give us either kind of node.

```
docker buildx build --platform linux/amd64,linux/arm64 -t jashanrattanpal/acit3495-auth:v1 --push ./auth
docker buildx build --platform linux/amd64,linux/arm64 -t jashanrattanpal/acit3495-storage:v1 --push ./storage
docker buildx build --platform linux/amd64,linux/arm64 -t jashanrattanpal/acit3495-video-upload:v1 --push ./video_upload
docker buildx build --platform linux/amd64,linux/arm64 -t jashanrattanpal/acit3495-video-streaming:v1 --push ./video_streaming
```

If you push under a different Docker Hub account, change the `image:` lines in
the yaml files to match. The repos need to be public or the cluster can't pull them.

## Connecting to the cluster

```
aws eks update-kubeconfig --region us-west-2 --name fenslaw-colis-brate
kubectl get nodepools
```

## Secrets

Not stored in the repo. Create them once in the cluster:

```
kubectl apply -f k8s/00-namespace.yaml
kubectl create secret generic app-secrets -n video-app \
  --from-literal=MYSQL_ROOT_PASSWORD=... \
  --from-literal=MYSQL_USER=app \
  --from-literal=MYSQL_PASSWORD=... \
  --from-literal=JWT_SECRET=... \
  --from-literal=DATABASE_URL=mysql://app:<MYSQL_PASSWORD>@mysql:3306/videodb
```

Use letters and numbers only for the password since it goes in a URL.
(In PowerShell use a backtick instead of `\` at the end of each line.)

## Deploying

Order matters: database first, then the tables, then everything else.

```
kubectl apply -f k8s/00-storageclass.yaml
kubectl apply -f k8s/01-mysql.yaml
kubectl rollout status statefulset/mysql -n video-app --timeout=600s
kubectl apply -f k8s/02-db-push-job.yaml
kubectl wait --for=condition=complete job/db-push -n video-app --timeout=300s
kubectl apply -f k8s/
```

Check it:

```
kubectl get pods -n video-app
kubectl get svc -n video-app
```

The EXTERNAL-IP of `video-upload` and `video-streaming` are the public URLs (use http).

## Things to know

- **db-push Job:** auth used to run `prisma db push` on startup. With more than one
  auth pod they'd all try at once, so it's a Job now and auth just starts the server.
  To rerun it after a schema change:
  `kubectl delete job db-push -n video-app && kubectl apply -f k8s/02-db-push-job.yaml`
- **storage is 1 replica on purpose:** EBS volumes can only attach to one node, so it
  uses the Recreate strategy instead of a rolling update.
- **mysql uses `subPath: mysql`:** a new EBS volume has a `lost+found` folder and MySQL
  won't start in a non-empty directory.
- **storage has `fsGroup: 1000`:** so the non-root node user can write to the volume.
- **auth's liveness probe is a TCP check, not /health:** /health checks the database,
  and we don't want auth pods restarting just because mysql is down.
- **metrics-server:** don't apply the upstream `components.yaml`. EKS already has
  metrics-server, and that file adds a `k8s-app` label to the service selector, which
  breaks it.

## Useful commands

```
kubectl top pods -n video-app
kubectl logs -n video-app -l app=video-upload --tail 20
kubectl exec -n video-app deploy/storage -- ls -la /data/videos
kubectl delete namespace video-app      # removes everything (including the volumes)
```
