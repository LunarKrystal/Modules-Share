const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");

const execFileAsync = promisify(execFile);

// ==============================
// CONFIG
// ==============================

const API_URL = "https://lvdpurple.site/graphql";

const CACHE_DIR = path.join(__dirname, "cache");
const STATE_FILE = path.join(CACHE_DIR, "LunarKrystal_atd.json");

const PLATFORM_CACHE_TTL = 30 * 60 * 1000;
const CLEANUP_DELAY = 30000;

const MAX_FILE_SIZE = 100 * 1024 * 1024;
const DOWNLOAD_TIMEOUT = 120000;

fs.ensureDirSync(CACHE_DIR);

// ==============================
// STATE MANAGER
// ==============================

const stateManager = {
	get() {
		try {
			return fs.existsSync(STATE_FILE) ? fs.readJsonSync(STATE_FILE) : {};
		} catch (error) {
			console.error("[AUTODOWN] State:", error.message);
			return {};
		}
	},

	set(data) {
		fs.writeJsonSync(STATE_FILE, data, { spaces: 4 });
	},
};

// ==============================
// CACHE
// ==============================

let platformCache = null;
let platformCacheTime = 0;

const processingMessages = new Set();

// ==============================
// GRAPHQL REQUEST
// ==============================

async function graphqlRequest(url) {
	const response = await axios.post(API_URL, { name: "lvdownloader", variables: { url, cookies: "" } }, { headers: { "Content-Type": "application/json" }, timeout: 60000, maxContentLength: MAX_FILE_SIZE });

	if (response.data?.errors?.length) {
		throw new Error(response.data.errors[0].message || "GraphQL request failed.");
	}

	return response.data?.data;
}

// ==============================
// GET PLATFORMS
// ==============================


async function getPlatforms(forceRefresh = false) {
	if (!forceRefresh && platformCache && Date.now() - platformCacheTime < PLATFORM_CACHE_TTL) return platformCache;
	
    const response = await axios.post(API_URL, { name: "lvdownloaderPlatforms", variables: {} }, { headers: { "Content-Type": "application/json" }, timeout: 30000 });
	const platforms = response.data?.data?.lvdownloaderPlatforms;
	
    if (!Array.isArray(platforms)) throw new Error("Không lấy được danh sách nền tảng từ API.");
	
    platformCache = platforms.map((platform) => ({
		key: platform.key,
		label: platform.label,
		patterns: (platform.patterns || [])
			.map((pattern) => {
				try {
					return new RegExp(pattern, "i");
				} catch (error) {
					console.error(`[AUTODOWN] Regex ${platform.key}:`, error.message);
					return null;
				}
			})
			.filter(Boolean),
	}));

	platformCacheTime = Date.now();

	return platformCache;
}

// ==============================
// DETECT PLATFORM
// ==============================

async function detectPlatform(url) {
	const platforms = await getPlatforms();

	for (const platform of platforms) {
		for (const regex of platform.patterns) {
			regex.lastIndex = 0;

			if (regex.test(url)) {
				return platform;
			}
		}
	}

	return null;
}

// ==============================
// DOWNLOAD API
// ==============================

async function downloadInfo(url) {
	const data = await graphqlRequest(url);
	const result = data?.lvdownloader;

	if (!result) throw new Error("API không trả về dữ liệu tải xuống.");
	if (result.error) throw new Error(result.message || "API tải xuống thất bại.");
    
	return result;
}

// ==============================
// MEDIA TYPE
// ==============================

function getMediaType(media) {
	const type = String(media.type || "").toLowerCase();
	const ext = String(media.extension || "").toLowerCase();
	const url = String(media.url || "").toLowerCase();

	if (type === "video" || ["mp4", "mov", "webm", "mkv"].includes(ext)) return "video";
	if (type === "audio" || ["mp3", "m4a", "wav", "aac", "ogg", "flac", "m3u8"].includes(ext) || /\.(mp3|m4a|wav|aac|ogg|flac|m3u8)(?:[?#]|$)/i.test(url)) return "audio";
	if (type === "image" || ["jpg", "jpeg", "png", "webp", "gif"].includes(ext)) return "image";
	
	return "unknown";
}

// ==============================
// FILE EXTENSION
// ==============================

function getExtension(media, type) {
	const ext = String(media.extension || "").toLowerCase().replace(/[^a-z0-9]/g, "");
	if (ext) return ext;
	if (type === "video") return "mp4";
	if (type === "audio") return "mp3";
	return "jpg";
}

// ==============================
// DOWNLOAD DIRECT FILE
// ==============================

async function downloadFile(url, type, extension, paths) {
	if (!url || typeof url !== "string") {
		throw new Error("URL media không hợp lệ.");
	}

	const fileName = `${type}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}.${extension}`;
	const filePath = path.join(CACHE_DIR, fileName);
	const response = await axios.get(url, { responseType: "arraybuffer", timeout: DOWNLOAD_TIMEOUT, maxContentLength: MAX_FILE_SIZE, maxBodyLength: MAX_FILE_SIZE });

	await fs.writeFile(filePath, response.data);
	paths.push(filePath);

	return fs.createReadStream(filePath);
}

// ==============================
// DOWNLOAD HLS
// ==============================

async function downloadHLS(url, paths) {
	if (!url || typeof url !== "string") throw new Error("URL HLS không hợp lệ.");

	const fileName = `audio_${Date.now()}_${Math.random().toString(36).slice(2, 9)}.mp3`;
	const filePath = path.join(CACHE_DIR, fileName);

	await execFileAsync("ffmpeg", ["-y", "-i", url, "-vn", "-c:a", "libmp3lame", "-b:a", "192k", "-f", "mp3", filePath], { timeout: 180000, maxBuffer: 10 * 1024 * 1024 });
	
    const stat = await fs.stat(filePath);
	if (!stat.size) throw new Error("FFmpeg không tạo được file audio.");

	paths.push(filePath);
	return fs.createReadStream(filePath);
}

// ==============================
// CAPTION
// ==============================

function createCaption(data, platform) {
	const details = data.details || {};

	return [
		`[ ${(data.source || platform.label || "AUTODOWN").toUpperCase()} ]`,
		`👤 Tác giả: ${data.author || "Không rõ"}`,
		`💬 Tiêu đề: ${data.title || "Không có"}`,
		data.duration_string ? `⏱ Thời lượng: ${data.duration_string}` : "",
		details.view_count != null ? `👁 Lượt xem: ${details.view_count}` : "",
		details.like_count != null ? `❤️ Lượt thích: ${details.like_count}` : "",
	]
		.filter(Boolean)
		.join("\n");
}

// ==============================
// PROCESS DOWNLOAD
// ==============================

async function processDownload(api, event, url, platform) {
	const { threadID, messageID } = event;

	const paths = [];

	try {
		const mediaData = await downloadInfo(url);

		const medias = Array.isArray(mediaData.medias) ? mediaData.medias : [];

		if (!medias.length) {
			return;
		}

		const caption = createCaption(mediaData, platform);

		const video = medias.find((media) => getMediaType(media) === "video");
		const audio = medias.find((media) => getMediaType(media) === "audio");
		const images = medias.filter((media) => getMediaType(media) === "image");

		let attachment = [];

		// Ưu tiên video
		if (video) {
			attachment.push(await downloadFile(video.url, "video", getExtension(video, "video"), paths));
		}

		// Nếu không có video thì tải audio
		else if (audio) {
			const extension = getExtension(audio, "audio");

			if (extension === "m3u8") {
				attachment.push(await downloadHLS(audio.url, paths));
			} else {
				attachment.push(await downloadFile(audio.url, "audio", extension, paths));
			}
		}

		// Nếu không có video/audio thì tải ảnh
		else if (images.length) {
			for (const media of images) {
				attachment.push(await downloadFile(media.url, "image", getExtension(media, "image"), paths));
			}
		}

		if (!attachment.length) return;

		await api.sendMessage({ body: caption, attachment }, threadID, messageID);
	} catch (error) {
		console.error(`[AUTODOWN] ${platform.key}:`, error.message);
	} finally {
		setTimeout(async () => {
			for (const file of paths) {
				try {
					await fs.remove(file);
				} catch (error) {
					console.error("[AUTODOWN] Cleanup:", error.message);
				}
			}
		}, CLEANUP_DELAY);
	}
}

// ==============================
// COMMAND CONFIG
// ==============================

module.exports.config = {
	name: "autodown",
	version: "2.1.0",
	hasPermssion: 2,
	credits: "Khôi",
	description: "Tự động tải video/ảnh/audio từ các nền tảng",
	commandCategory: "Tiện ích",
	usages: "[on/off/status/list] hoặc gửi link",
	cooldowns: 5,
};

// ==============================
// COMMAND RUN
// ==============================

module.exports.run = async ({ api, event, args }) => {
	const { threadID } = event;

	const state = stateManager.get();
	const cmd = args[0]?.toLowerCase();

	// ON / OFF
	if (cmd === "on" || cmd === "off") {
		state[threadID] = { enabled: cmd === "on" };
		stateManager.set(state);
		return api.sendMessage(`✅ Đã ${cmd === "on" ? "BẬT" : "TẮT"} tự động tải.`, threadID);
	}

	// STATUS
	if (cmd === "status") {
		const enabled = state[threadID]?.enabled !== false;
		return api.sendMessage(`📦 Trạng thái: ${enabled ? "✅ BẬT" : "❌ TẮT"}`, threadID);
	}

	// LIST
	if (cmd === "list") {
		try {
			const platforms = await getPlatforms(true);
			const list = platforms.map((platform, index) => `${index + 1}. ${platform.label} (${platform.key})`);
			return api.sendMessage("📌 DANH SÁCH NỀN TẢNG HỖ TRỢ:\n\n" + (list.join("\n") || "Không có dữ liệu."), threadID);
		} catch (error) {
			return api.sendMessage(`❌ Lỗi lấy danh sách: ${error.message}`, threadID);
		}
	}

	return api.sendMessage("❓ Sử dụng: autodown [on/off/status/list]", threadID);
};

// ==============================
// HANDLE EVENT
// ==============================

module.exports.handleEvent = async ({ api, event }) => {
	const { threadID, messageID, body } = event;

	if (!body || !threadID || !messageID) return;

	// Kiểm tra trạng thái
	const state = stateManager.get();

	if (state[threadID]?.enabled === false) return;

	// Lấy URL
	const urls = body.match(/https?:\/\/[^\s<>"']+/gi);

	if (!urls) return;

	if (processingMessages.has(messageID)) return;

	// Lọc URL
	const cleanURLs = urls.map((url) => url.replace(/[.,!?;:)\]}]+$/g, ""));

	processingMessages.add(messageID);

	try {
		for (const url of cleanURLs) {
			const platform = await detectPlatform(url);
			if (!platform) continue;

			await processDownload(api, event, url, platform);

			// Một tin nhắn chỉ xử lý một URL
			break;
		}
	} catch (error) {
		console.error("[AUTODOWN] HandleEvent:", error.message);
	} finally {
		processingMessages.delete(messageID);
	}
};
