const axios = require("axios");

module.exports.config = {
    name: "removebg",
    version: "2.0.0",
    hasPermssion: 0,
    credits: "Khôi",
    description: "Xóa nền ảnh.",
    commandCategory: "Tiện ích",
    usages: "[Reply ảnh hoặc dán link ảnh]",
    cooldowns: 5
};

const API_URL = "https://lvdpurple.site/graphql";

module.exports.run = async function ({ api, event, args }) {
	const { threadID, messageID, messageReply, type } = event;
	let imageUrl = "";

	if (type === "message_reply" && messageReply?.attachments?.[0]?.type === "photo") imageUrl = messageReply.attachments[0].url;
	else if (args[0]?.startsWith("http")) imageUrl = args[0];

	if (!imageUrl) return api.sendMessage("📸 Reply 1 ảnh hoặc dán link để xóa nền!", threadID, messageID);

	let processingMessage;
	try {
		processingMessage = await api.sendMessage("⏳ Đang xử lý xóa nền ảnh...", threadID);

		const response = await axios.post(
			API_URL,
			{ name: "snapedit", variables: { url: imageUrl, mode: "bg", quality: "", zoomFactor: "", objects: "" } },
			{ headers: { "Content-Type": "application/json" }, timeout: 120000, maxContentLength: 30 * 1024 * 1024 },
		);

		const result = response.data?.data?.snapedit;
		if (!result || !result.data) throw new Error(response.data?.errors?.[0]?.message || "API không trả về ảnh đã xử lý.");

		const imageBuffer = Buffer.from(result.data, "base64");
		if (!imageBuffer.length) throw new Error("Dữ liệu ảnh không hợp lệ.");

		await api.sendMessage({ body: "✅ Đã xóa nền ảnh thành công!", attachment: imageBuffer }, threadID, messageID);
	} catch (error) {
		console.error("[REMOVEBG]", error);

		api.sendMessage(`❌ Lỗi khi xử lý ảnh: ${error.response?.data?.errors?.[0]?.message || error.message}`, threadID, messageID);
	} finally {
		// Không cần xóa cache vì sử dụng Buffer trong RAM
	}
};
