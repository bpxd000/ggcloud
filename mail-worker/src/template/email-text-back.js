// [S63] 纯文本邮件的 TG 预览模板。
// 官方 email-text.js 会把正文里所有 < > & 转义（防注入，必须保留）；
// 原来自研把「返回邮件列表」的 HTML 直接拼进 text 再交给它，结果标签被转义、
// 在页面上显示成源码。这里正文照旧转义，链接作为真正的 HTML 单独追加在正文之后。
export default function emailTextBackTemplate(text, backUrl) {
	const escapedText = String(text || '')
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;');
	const back = backUrl
		? `<br><br><a href="${backUrl}" style="color:#0E70DF;text-decoration:none;">返回邮件列表</a>`
		: '';
	return `<!DOCTYPE html>
<html lang='zh-CN' >
<head>
    <meta charset='UTF-8'>
    <meta name='viewport' content='width=device-width, initial-scale=1.0'>
    <style>
        html {
            margin: 0;
            padding: 0;
            background: #FFF;
        }

        body {
        		box-sizing: border-box;
        		margin: 0;
        		padding: 10px 10px;
            width: 100%;
            height: 100%;
            overflow: auto;
        }

        span {
        		font-family: inherit;
						white-space: pre-wrap;
						word-break: break-word;
        }

    </style>
</head>
<body>
<span>${escapedText}</span>${back}
</body>
</html>`
}
