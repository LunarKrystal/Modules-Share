# 🌙 Modules-Share

<p align="center">
  <b>A collection of useful modules and commands for Messenger bots.</b>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-Required-339933?style=for-the-badge&logo=node.js&logoColor=white" />
  <img src="https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" />
  <img src="https://img.shields.io/badge/Status-Active-2ea44f?style=for-the-badge" />
  <img src="https://img.shields.io/badge/License-MIT-blue?style=for-the-badge" />
</p>

<p align="center">
  <i>Developed and maintained by LunarKrystal</i>
</p>

---

## 📖 Introduction

**Modules-Share** is a collection of JavaScript modules designed for Messenger bots.

This repository provides useful commands, utilities, and integrations with external APIs to extend bot functionality.

The project is designed with simplicity, modularity, and extensibility in mind, making it easy to install existing commands or contribute new ones.

### ✨ Features

- 📦 Modular command architecture.
- ⚡ Lightweight and asynchronous JavaScript.
- 🔗 Integration with external APIs through Axios.
- 🎬 Automatic media downloading from supported platforms.
- 🖼️ Image background removal using SnapEdit API.
- 🧹 Automatic temporary file cleanup.
- 💾 Persistent command settings.
- 🔧 Easy to extend with new commands.
- 🚀 Designed for future expansion.

---

## 📂 Repository Structure

```text
Modules-Share/
│
├── commands/
│   ├── autodown.js       # Automatic media downloader
│   └── removebg.js       # Image background removal
│
├── README.md
└── LICENSE
```

> Additional commands will be added to the `commands/` directory as the project grows.

---

## 📋 Available Commands

| Command | Description | Category |
|---|---|---|
| `autodown` | Automatically downloads media from supported platforms | Utility |
| `removebg` | Removes image backgrounds | Utility |

---

## 🚀 Installation

### Requirements

Make sure your environment has:

- Node.js
- npm
- A compatible Messenger bot framework
- Internet connection

**Additional requirement:**

FFmpeg is required by `autodown` for processing HLS audio streams (`.m3u8`).

### 1. Clone repository

```bash
git clone https://github.com/LunarKrystal/Modules-Share.git
```

```bash
cd Modules-Share
```

### 2. Install dependencies

```bash
npm install axios fs-extra
```

### 3. Install FFmpeg

For Ubuntu / Debian:

```bash
sudo apt update
sudo apt install ffmpeg
```

Verify installation:

```bash
ffmpeg -version
```

### 4. Copy commands

Copy the desired `.js` files from the `commands/` directory into your bot's command directory.

Example:

```text
YourBot/
└── modules/
    └── commands/
        ├── autodown.js
        └── removebg.js
```

Restart your bot and check whether the commands have loaded successfully.

> Installation paths may differ depending on your bot framework.

---

## 🧩 Commands Documentation

### 1. Autodown

<kbd>autodown</kbd>

Automatically detects links sent in conversations and downloads available media.

**Features:**

- Automatic URL detection.
- Platform identification using regular expressions provided by the GraphQL API.
- Video, audio, and image support.
- HLS audio processing using FFmpeg.
- Multiple image attachments.
- Persistent enable/disable settings per conversation.
- Automatic cache cleanup.

**Usage:**

| Command | Description |
|---|---|
| `autodown on` | Enable automatic downloading |
| `autodown off` | Disable automatic downloading |
| `autodown status` | Check current status |
| `autodown list` | Display supported platforms |

**Supported platforms**

The platform list is retrieved dynamically from the API rather than hardcoded in the module.

Examples of platforms provided by the API:

- YouTube
- Facebook
- CapCut
- Instagram
- Threads
- TikTok
- Douyin
- SoundCloud
- Twitter / X
- Pinterest
- Medal.tv
- NhacCuaTui
- Zing MP3
- Shopee

Actual URL recognition depends on the regular expressions returned by the API. A platform with no patterns may not be recognized automatically.

**How it works:**

1. Detect URLs in incoming messages.
2. Retrieve platform patterns from GraphQL.
3. Identify the matching platform.
4. Send the URL to the downloader API.
5. Process the returned media.
6. Send the resulting attachment to the conversation.
7. Clean up temporary files.

---

### 2. RemoveBG

<kbd>removebg</kbd>

Removes the background from images using the SnapEdit GraphQL API.

**Features:**

- Reply to an image to remove its background.
- Provide an image URL directly.
- Base64 image decoding.
- PNG output support.
- No temporary image files required.

**Usage:**

| Command | Description |
|---|---|
| `removebg` | Reply to an image and execute the command |
| `removebg IMAGE_URL` | Remove the background from an image URL |

**How it works:**

1. Receive an image URL.
2. Send the image URL to the SnapEdit API.
3. Receive the processed image as Base64.
4. Decode Base64 into a Buffer.
5. Send the resulting image back to the conversation.

---

## 🔌 API Integrations

This project uses external APIs hosted at:

`https://lvdpurple.site/graphql`

### Autodown API

**Retrieve supported platforms:**

```bash
curl -X POST 'https://lvdpurple.site/graphql' \
-H 'Content-Type: application/json' \
--data '{"name":"lvdownloaderPlatforms","variables":{}}'
```

**Download media:**

```bash
curl -X POST 'https://lvdpurple.site/graphql' \
-H 'Content-Type: application/json' \
--data '{"name":"lvdownloader","variables":{"url":"YOUR_URL","cookies":""}}'
```

### SnapEdit API

**Remove image background:**

```bash
curl -X POST 'https://lvdpurple.site/graphql' \
-H 'Content-Type: application/json' \
--data '{"name":"snapedit","variables":{"url":"YOUR_IMAGE_URL","mode":"bg","quality":"","zoomFactor":"","objects":""}}'
```

**Response format:**

```json
{
  "data": {
    "snapedit": {
      "encoding": "base64",
      "contentType": "image/png",
      "data": "BASE64_IMAGE_DATA"
    }
  }
}
```

> API availability, supported platforms, response formats, and usage limitations are controlled by the external API provider and may change independently of this repository.

---

## 🛠️ Adding New Commands

Modules-Share is designed to support additional commands without changing the existing architecture.

To add a new command:

### Step 1. Create a JavaScript file

Create a new file inside:

```text
commands/
```

Example:

```text
commands/
└── example.js
```

### Step 2. Define command configuration

```javascript
module.exports.config = {
    name: "example",
    version: "1.0.0",
    hasPermssion: 0,
    credits: "LunarKrystal",
    description: "Example command",
    commandCategory: "Utility",
    usages: "example",
    cooldowns: 5
};
```

### Step 3. Implement command logic

```javascript
module.exports.run = async ({ api, event, args }) => {
    const { threadID, messageID } = event;

    return api.sendMessage(
        "Hello from Modules-Share!",
        threadID,
        messageID
    );
};
```

### Step 4. Test and contribute

Test your command in the bot environment before submitting it to the repository.

**Contribution guidelines:**

- Use asynchronous functions where appropriate.
- Handle errors properly.
- Avoid unnecessary dependencies.
- Keep commands independent.
- Use descriptive variable and function names.
- Preserve original credits.
- Document external API dependencies.
- Avoid hardcoding sensitive information.

---

## 🔐 Security & Best Practices

- Never commit API keys, passwords, or private cookies.
- Validate external URLs before processing them.
- Handle API errors and network timeouts.
- Limit downloaded file sizes.
- Clean up temporary files after processing.
- Avoid exposing sensitive user information.
- Respect platform terms of service and content ownership.
- Use external APIs responsibly.

---

## 🗺️ Roadmap

The project is intended to grow over time.

- [x] Automatic media downloader
- [x] Image background removal
- [x] GraphQL API integration
- [x] Dynamic platform detection
- [x] HLS audio processing
- [ ] More image utilities
- [ ] Video and audio utilities
- [ ] Text processing commands
- [ ] AI-powered commands
- [ ] More API integrations
- [ ] Improved documentation
- [ ] Automated testing

Suggestions and contributions are welcome!

---

## 🤝 Contributing

Contributions are welcome.

If you have an idea for a new command, an improvement, or a bug fix:

1. Fork this repository.
2. Create a new branch.
3. Implement your changes.
4. Test your code.
5. Submit a Pull Request with a clear description.

Please ensure your contribution follows the project's coding conventions.

---

## 📜 License

This project is intended to be distributed under the MIT License.

See the `LICENSE` file for details.

---

## 👨‍💻 Credits

**Maintainer:** LunarKrystal

Thanks to everyone who contributes, tests, reports bugs, and helps improve this project.

If you find this repository useful, consider giving it a ⭐ on GitHub!

---

<p align="center">
  <b>🌙 Modules-Share</b>
  <br/>
  <i>Useful modules. Simple integration. Endless possibilities.</i>
</p>
