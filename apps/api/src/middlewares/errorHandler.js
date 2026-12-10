module.exports = (err, req, res, next) => {
  console.error(err);
  if (err.type === 'entity.parse.failed')
    return res.status(400).json({ error: 'JSON không hợp lệ' });
  if (err.code === 'P2025')
    return res
      .status(409)
      .json({ error: 'Trạng thái hiện tại không cho phép thao tác này' });
  if (err.code === 'P2002')
    return res.status(409).json({ error: 'Dữ liệu bị trùng' });
  if (err.code === 'P2010' && err.meta?.code === '23505')
    return res.status(409).json({
      error: 'Bệnh nhân đã có lượt khám đang hoạt động tại phòng khám này trong hôm nay',
    });
  if (err.code === 'P2003')
    return res
      .status(400)
      .json({ error: 'Dữ liệu tham chiếu không tồn tại hoặc không khớp' });
  if (err.code === 'P2023')
    return res.status(400).json({ error: 'ID không hợp lệ' });
  if (err.code === 'QUEUE_NOT_OPEN')
    return res.status(409).json({ error: err.message });
  if (err.code === 'CLS_ROOM_NOT_CONFIGURED')
    return res.status(409).json({ error: err.message });
  if (['QUEUE_ENTRY_CHANGED', 'ACTIVE_QUEUE_DUPLICATE'].includes(err.code))
    return res.status(409).json({ error: err.message });
  if (err.code === 'TRANSFER_INVALID_DESTINATION')
    return res.status(400).json({ error: err.message });
  if (err.code === 'NOTIFICATION_NOT_CONFIGURED')
    return res.status(503).json({ error: err.message });
  if (err.code === 'NOTIFICATION_UNAVAILABLE')
    return res.status(502).json({ error: err.message });
  if (err.code === 'P2010')
    return res.status(400).json({ error: err.meta?.message || 'Lỗi truy vấn' });
  res.status(500).json({ error: 'Lỗi server' });
};
