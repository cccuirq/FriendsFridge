# Azure student VM deployment

This configuration runs the Node web app, MongoDB replica set, CPU-only
YOLO-World + CLIP service, and Caddy HTTPS proxy on one Ubuntu 24.04 x86-64 VM.
It uses Linux host networking so the application, database, and recognition
service keep their existing loopback bindings. Only Caddy needs public ports
80 and 443. Do not expose MongoDB or the recognition port.

## Prepare the VM

Use the **Azure for Students** subscription, keep its spending limit, and
select a region and VM size available to that subscription. Start with at least
4 GiB RAM. This deployment uses student credits; it is not an unlimited free VM.
Compute, public IP, disk, and network use consume the student credit. Keep
Spending Limit set to On. Do not upgrade the subscription or add a paid
Marketplace service. The Denmark East rate was not published in the portal
or retail pricing API during deployment, so no monthly cost estimate is
claimed here.

Copy the project to the VM and run:

```sh
sudo bash deploy/bootstrap.sh
cd deploy
printf 'SITE_HOST=your-vm-hostname\n' > .env
sudo docker compose config --quiet
sudo docker compose up -d --build
```

The first recognition image build downloads the official YOLO and CLIP weights
and prepares the shared vocabulary. It can take several minutes. The image
uses Python 3.11 and CPU-only PyTorch 2.7.1 / torchvision 0.22.1 to avoid CUDA
downloads; all remaining requirements come from the existing recognition file.
The VM bootstrap configures 4 GiB swap to help during the initial model build.

The web container initializes the schema and seeds missing ingredients and
example recipes before starting. No local development database or user data
is copied. MongoDB data and HTTPS certificates are stored in Docker volumes.

## Check the deployment

```sh
sudo docker compose ps
curl --fail https://your-vm-hostname/api/health
curl --fail http://127.0.0.1:8001/health
sudo docker compose logs --tail=100 recognition
```

Verify registration, sign-in, inventory editing, messages, and photo recognition
from the HTTPS website. A real photo must return model suggestions and confirmed
suggestions must appear in the user's inventory before deployment is complete.

## Maintain and stop

Use the [copy-and-paste Cloud Shell update commands](../README.md#update-the-live-deployment)
to back up the original deployment files, switch to `main`, pull the latest
code, and rebuild the services. The vocabulary is prepared during the
recognition image build. Keep the
application at one instance because realtime notification subscribers are
currently held in process memory.

`sudo docker compose down` stops containers and preserves the data volumes.
Do not add `--volumes` unless intentionally deleting the database. Back up the
database before deleting or replacing the VM. Stopping the operating system
alone does not release Azure compute billing: deallocate the VM in Azure when
it is no longer needed. Disks and reserved public IP resources can still incur
charges after deallocation.

## Live deployment — December 8, 2026

- Website: https://friendsfridge-rqc-20261208.denmarkeast.cloudapp.azure.com/
- Resource group: `friends-fridge-student`
- VM: `friends-fridge`, Denmark East, `Standard_B2als_v2` (2 vCPUs / 4 GiB)
- Source commit: `f19948309555e7c0eac8a029246d66dfb0fc3bdd`
- Azure for Students spending limit: **On**. No paid subscription upgrade.
- Public application ports: 80 and 443; no public SSH, MongoDB or model port.
- Fresh cloud database: users register through the website.

The public HTTPS smoke test passed registration, secure session cookies,
login/logout, dictionary reads, real YOLO-World + CLIP inference using the
repository's apple photo, confirmation into MongoDB inventory, and idempotent
retry. The detected and saved ingredient was apple. This is a deployment smoke
test, not a measurement of model accuracy. The deployed source revision's 42 Node tests also
passed before deployment.

Deployment metadata and the dedicated SSH key are retained under the ignored
`.local/azure-deploy/` directory on the deployment computer. Never publish that
private key. The server runs through Docker restart policies and retains its
MongoDB data in a named Docker volume.
