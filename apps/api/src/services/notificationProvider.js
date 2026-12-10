function isNotificationConfigured() {
  const endpoint = process.env.NOTIFICATION_PROVIDER_URL;
  const token = process.env.NOTIFICATION_PROVIDER_TOKEN;
  return Boolean(endpoint && token);
}

async function deliverNotification({ recipient, template, data }) {
  const endpoint = process.env.NOTIFICATION_PROVIDER_URL;
  const token = process.env.NOTIFICATION_PROVIDER_TOKEN;
  if (!isNotificationConfigured()) {
    const error = new Error('Dịch vụ gửi thông báo chưa được cấu hình');
    error.code = 'NOTIFICATION_NOT_CONFIGURED';
    throw error;
  }

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ recipient, template, data }),
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    const error = new Error('Không thể kết nối dịch vụ gửi thông báo');
    error.code = 'NOTIFICATION_UNAVAILABLE';
    throw error;
  }
  if (!response.ok) {
    const error = new Error('Dịch vụ gửi thông báo từ chối yêu cầu');
    error.code = 'NOTIFICATION_UNAVAILABLE';
    throw error;
  }
}

module.exports = { deliverNotification, isNotificationConfigured };
