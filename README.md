# node-krm

Extensible declarative API using KRM

## Getting Started

1. Install dependencies

```shell
npm i
```

2. Install Git Hooks

```shell
npm run prepare
```

3. Run the application

```shell
npm run server:dev
```

## Deployment

### Deploy using Podman / Docker

Build Image locally:

```shell
podman build -t $(jq -r .name package.json):$(jq -r .version package.json) -t $(jq -r .name package.json):latest .
```

This will create an image with name node-krm and two tags: project version and latest.

There is also an example docker-compose file available in the `docker/` directory.
