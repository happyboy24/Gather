# Gather — Live Photo Wall

A local-first live photo wall with a responsive React camera experience, WebP image processing, a SQLite-backed REST API, S3-compatible object storage, and Socket.IO updates.

## Run locally

Requirements: Node.js 20+, npm, and Docker Compose.

```sh
npm install
docker compose up -d
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Grant camera permission to take a photo, or use **Add a photo → Upload photo**. Camera access requires HTTPS outside `localhost`.

LocalStack emulates the S3 API at `http://localhost:4566`. SQLite data is stored in `server/data/tiles.sqlite`; uploaded objects are kept in the Docker volume `localstack_data`.

## What is included

- Responsive dense collage grid with orientation-aware spans and featured recent images.
- Camera access with front/back switching, graceful permission fallback, file upload, and WebP resizing to a maximum 1080px edge.
- Full-screen photo view with FLIP expand/collapse, swipe-down dismissal, and browser Back support.
- Direct browser-to-S3-compatible storage uploads using short-lived presigned URLs.
- REST endpoints for upload reservation, upload finalization, newest-first pagination, and protected photo deletion.
- Socket.IO events for newly added and deleted photos.
- SQLite persistence, upload rate limiting, WebP signature/MIME checks, and an 8 MB object-size limit.

## API

- `GET /api/health`
- `GET /api/tiles?limit=30&before=<opaque cursor from the previous page>`
- `POST /api/tiles/upload-url` — JSON: `{ "mimeType": "image/webp", "width": 1080, "height": 810, "size": 12345 }`
- `POST /api/tiles` — JSON: `{ "id": "<reservation UUID>", "objectKey": "tiles/<UUID>.webp", "width": 1080, "height": 810 }`
- `DELETE /api/tiles/:id` — requires the `x-admin-token` header matching `ADMIN_DELETE_TOKEN`

The browser uses Vite proxies for `/api` and `/socket.io`. To connect from elsewhere, configure `CLIENT_ORIGIN`, `S3_ENDPOINT`, and `S3_PUBLIC_ENDPOINT` for your deployment. The public S3 endpoint must be reachable by the browser and support the bucket CORS policy, which the API configures at startup.

`server/src/services/moderationService.ts` is an allow-all integration seam, not an active content filter. Configure a real moderation provider before exposing this wall to untrusted users.
