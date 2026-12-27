# Connect Setline to your assistants

You need one running server for your personal journal. Your iPhone and each assistant connect to it independently. An assistant can save tomorrow’s workout while your phone is off. Your next iPhone sync downloads it. Closing your laptop also stops a server running on the laptop.

The app and server contain no paid model API calls. Your existing chat product handles the photo, video transcript or conversation. Check that the account lets you add a custom MCP server and use write tools. Hosting cannot unlock a disabled connector.

## Choose a connection

| Use case | Connection |
| --- | --- |
| Local Mac and iPhone simulator | Run `npm start` from `server`. Set the app URL to `http://127.0.0.1:8787`. For a local assistant, use the stdio configuration from `npm run setup`. |
| ChatGPT with a private Mac server | If your workspace supports [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels), point a private tunnel at the stdio command printed by setup. Restrict the tunnel and plugin to yourself. Stdio grants full access to the one journal. Your Mac must stay awake. |
| ChatGPT, Claude and a physical phone, even when the Mac sleeps | Use a publicly reachable HTTPS address with OAuth and an always-on server. The rest of this guide uses AWS Lightsail. |

The app uses the server root plus `/v1/sync`. Assistants use `/mcp`. Both use the same database. Only link the server to personal accounts you trust. All approved clients can read and write this one journal.

## AWS Lightsail setup

This is a deployment recipe. Running it creates billable infrastructure. A [Linux Lightsail instance with public IPv4 and 1 GB RAM](https://aws.amazon.com/lightsail/pricing/) is listed at $7/month, about $84 per year before taxes, domains, snapshots or usage beyond the bundle. Check your [credit’s applicable products and expiration date](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/credit-details-reference.html) first. Set a billing alert.

1. Create an Ubuntu 24.04 LTS Linux instance, [attach a static IPv4 address](https://docs.aws.amazon.com/lightsail/latest/userguide/lightsail-create-static-ip.html) and point a DNS A record you control at it. This guide uses `fitness.example.com`. Replace it with your own hostname. Only publish an AAAA record if IPv6 reaches this same host.
2. In the [Lightsail firewall](https://docs.aws.amazon.com/lightsail/latest/userguide/understanding-firewall-and-port-mappings-in-amazon-lightsail.html), allow public TCP 80 and 443. Restrict SSH on TCP 22 to your admin address. Keep port 8787 private. Apply equivalent rules for IPv6 if enabled.
3. Connect over SSH and install [Docker Engine and the Compose plugin](https://docs.docker.com/engine/install/ubuntu/). Check `sudo docker compose version`. Use a dedicated host, update the operating system, and keep SSH keys private.
4. From your Mac, copy only the server source and deployment files. Replace `ubuntu@fitness.example.com` with your SSH destination. If you use a key file, add the appropriate `-i` option to SSH.

```sh
cd server
tar -czf - .dockerignore Dockerfile compose.yaml package.json package-lock.json src preview/creators.json preview/muscles.json preview/splits.json preview/face.json preview/presets.js preview/history.js |
  ssh ubuntu@fitness.example.com 'mkdir -p ~/setline && tar -xzf - -C ~/setline'
```

5. In your Ubuntu SSH session, generate keys on the server. Keep the file private. This command leaves an existing configuration intact.

```sh
cd ~/setline
umask 077
if [ ! -f .env ]; then
  {
    printf '%s\n' 'PUBLIC_ORIGIN=https://fitness.example.com'
    printf '%s\n' 'TIME_ZONE=Asia/Kolkata'
    printf 'APP_KEY=%s\n' "$(openssl rand -hex 32)"
    printf 'OWNER_KEY=%s\n' "$(openssl rand -hex 32)"
  } > .env
fi
sudo install -d -m 700 -o 1000 -g 1000 data
```

Edit `.env` privately to confirm the hostname and time zone. `PUBLIC_ORIGIN` is the HTTPS origin only, without `/mcp`. The Node container writes as UID 1000. Keep the two keys separate. No one needs your AWS credentials in chat.

### Move an existing local server before starting the cloud server

Skip this section if you only logged on the iPhone and have never synced it to a server. Those offline entries upload on first connection.

If your iPhone already synced with your Mac, preserve that journal’s identity. Stop writing to the Mac server and any local stdio clients. In a terminal on your Mac, from the project’s `server` directory, create a consistent SQLite backup. Use a new, empty destination on the host.

```sh
umask 077
snapshot_dir="$(mktemp -d)"
sqlite3 data/setline.sqlite ".backup '$snapshot_dir/setline.sqlite'"
sqlite3 "$snapshot_dir/setline.sqlite" 'PRAGMA integrity_check;'
ssh ubuntu@fitness.example.com 'test ! -e ~/setline/data/setline.sqlite && (umask 077; set -C; cat > ~/setline/data/setline.sqlite)' < "$snapshot_dir/setline.sqlite"
```

The transfer assumes the standard Ubuntu account with UID 1000. Verify the integrity result is `ok`, confirm the remote file belongs to UID 1000, and protect the local snapshot. Never copy a live SQLite file by itself. Keep one authoritative server after migration. Do not continue logging through the old Mac stdio configuration.

### Start and verify

In the Ubuntu SSH session, run the following from `~/setline`.

```sh
sudo docker compose config --quiet
sudo docker compose up -d --build
sudo docker compose ps
curl -fsS https://fitness.example.com/health
curl -fsS https://fitness.example.com/.well-known/oauth-protected-resource/mcp
curl -sS -o /dev/null -w '%{http_code}\n' https://fitness.example.com/mcp
```

[Caddy](https://caddyserver.com/docs/automatic-https) obtains and renews the certificate. Allow time for DNS and certificate issuance. Health must return `{"ok":true}`, discovery must name your public HTTPS `/mcp` resource, and an unauthenticated MCP request must return **401**. If the proxy shows a 502, inspect `sudo docker compose logs --tail 30 setline` locally. Avoid sharing logs or rendered configuration with secrets.

## Link the iPhone

1. Choose **Connect an existing journal** during setup or go to **Workouts → sliders → Sync**.
2. If moving from the local server, disconnect the old iPhone connection first. Your local data stays on the device.
3. Use `https://fitness.example.com` and the server’s **APP_KEY**. Tap **Connect and sync**.
4. Check the latest weigh-in and a known routine. If the database ID differs, Setline pauses sync to avoid mixing journals. Restore the correct database on the host.

## Link Codex

1. After email signup, choose **Add to Codex** below **Continue** or in **Settings → Account**. If you haven’t connected to a server, pair your iPhone first.
2. Copy the command and run it in Terminal on the Mac where you use Codex. For a hosted journal it looks like `codex mcp add setline --url 'https://fitness.example.com/mcp'`. Alternatively, use [Codex MCP settings](https://developers.openai.com/codex/mcp/) to add the URL with Streamable HTTP.
3. Approve access on your own Setline page with **OWNER_KEY**. Codex returns to a temporary address on your Mac. Restart Codex and type `/mcp` to check the connection.

## Link ChatGPT

Use [OpenAI’s custom MCP guide](https://developers.openai.com/api/docs/guides/custom-mcp-server) for current account availability and labels.

1. On ChatGPT web, open **Plugins**, select **+** and add a custom MCP server named **Setline**.
2. Use `https://fitness.example.com/mcp` and **OAuth**. Choose dynamic client registration (DCR) when asked. Leave fixed client credentials empty.
3. Review the requested access, create the private plugin, then connect and install it for yourself. On your own Setline HTTPS page, confirm the callback belongs to `chatgpt.com`. Enter **OWNER_KEY** there. Keep the key out of the chat.
4. In a new chat, select Setline using **@**. Ask for today’s log first. Review any confirmation before allowing a write.

## Link Claude

See [Claude’s custom connector instructions](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) for plan and workspace controls.

1. Choose **Add to Claude** after signup or in **Settings → Account**. The [Claude install link](https://claude.com/docs/connectors/building/directory-vs-custom#share-an-install-link) prefills your server’s MCP address. If the form does not open, use **Share MCP address** in Setline Settings and paste it into Claude’s **Add custom connector** form on the web.
2. Choose **OAuth** and automatic registration (DCR). Connect to your server. Confirm the callback host is `claude.ai` before entering **OWNER_KEY** on your own HTTPS page.
3. Enable the connector for the conversation. Request a list of saved routines. Ask Claude to schedule one for tomorrow and confirm it in **Calendar** on the phone.

## Link another MCP client

Setline supports local stdio and remote Streamable HTTP. Both accept the [2026-07-28 and earlier 2025 protocols](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28). The server uses a single journal across both transports.

- For a trusted desktop client with stdio, use the configuration printed by `npm run setup` while your journal is on the Mac. If it has moved to the host, you can run the hosted process over SSH with `ssh -T ubuntu@fitness.example.com 'cd ~/setline && sudo -n docker compose exec -T setline node src/index.js --stdio'` if you already have noninteractive access to that command. Do not give a chat assistant your SSH keys.
- For another remote client that supports OAuth dynamic registration and PKCE, get its exact HTTPS callback URL from its own documentation. Add `EXTRA_MCP_REDIRECT_URI=https://client.example.com/oauth/callback` to the server’s private `.env` with that URL and run `sudo docker compose up -d --force-recreate setline`. Use the same `/mcp` address as above. Carefully check the callback host when approving it. Remove the setting and recreate the container to stop accepting that callback.

Hosted registration accepts the listed ChatGPT and Claude callbacks and the Codex desktop loopback format on `127.0.0.1` with a temporary port and `/callback` or `/callback/{id}`. A local development server also accepts other loopback paths. Each assistant requires owner approval.

## Keep the journal private

- **APP_KEY** authorizes iPhone sync. **OWNER_KEY** approves assistant connections. Never embed them in the MCP URL. Setline uses [OAuth discovery, PKCE and resource binding](https://developers.openai.com/plugins/build/auth). An approved client receives an hour-long access token. A client requesting offline access also receives a rotating refresh token valid for 30 days.
- Disconnect an assistant from its connector settings to stop using it. To invalidate all assistant grants, change **OWNER_KEY** to a new random 32-byte secret in the private `.env` file and recreate the Setline container with `sudo docker compose up -d --force-recreate setline`. Rotate **APP_KEY** separately if needed, then reconnect the iPhone. Rotating the owner key does not disable direct filesystem or SSH access.
- Back up `data/setline.sqlite` with SQLite’s online backup command or stop writers before copying the database and its sidecar files. Store backups encrypted and restrict access. Test restoration in a separate directory. The app stores a copy on the phone. It is not a replacement for an independent backup.
- Keep **one** Setline instance per journal. To update the code, repeat the source transfer and run `sudo docker compose up -d --build`. The `data` folder is a host bind mount. Preserve it, the keys and the Caddy volumes.
- To stop the service, run `sudo docker compose stop`. Stopping containers does not end AWS billing. Review your instance, static IP, snapshots and DNS resources separately when retiring the service.
