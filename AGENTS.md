# Local development

Use the Dockerfile for the Next.js development environment. From the repo root:

```sh
docker build -t portfolio-local .
docker run --rm -p 127.0.0.1:3000:3000 portfolio-local
```

Run checks in the same image with `docker run --rm portfolio-local pnpm lint` and
`docker run --rm portfolio-local pnpm build`.

The homepage hero uses the cursor-driven Vortex effect.
