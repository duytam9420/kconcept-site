// Static site: serve the costume grid from saved JSON; the booking form hands the request to Zalo.

// The site has no server: a booking request is copied as a message and Zalo opens to send it to K concept.
var kcLastForm = null;
document.addEventListener('submit', function (e) { kcLastForm = e.target; }, true);
function kcZaloHandoff(body) {
  var f = function (k) { return String(body.get(k) || '').trim(); };
  var form = kcLastForm, need = {};
  if (!f('name')) need.name = 'Vui lòng nhập họ tên.';
  if (!/^[0-9 +.]{9,15}$/.test(f('phone'))) need.phone = 'Vui lòng nhập số điện thoại đúng.';
  if (!f('service')) need.service = 'Vui lòng chọn dịch vụ.';
  if (Object.keys(need).length) {
    return Promise.resolve(new Response(JSON.stringify({ success: false, data: { message: 'Vui lòng kiểm tra lại các ô được đánh dấu.', fields: need } }), { headers: { 'Content-Type': 'application/json' } }));
  }
  var opt = form && form.querySelector('[name="service"] option:checked');
  var lines = ['Chào K concept, mình muốn đặt lịch:', 'Dịch vụ: ' + (opt ? opt.textContent.trim() : f('service'))];
  if (f('item')) lines.push('Concept / mã trang phục: ' + f('item'));
  if (f('date')) lines.push('Ngày dự kiến: ' + f('date').split('-').reverse().join('/'));
  if (f('date_return')) lines.push('Ngày trả đồ: ' + f('date_return').split('-').reverse().join('/'));
  lines.push('Họ tên: ' + f('name'), 'Số điện thoại: ' + f('phone'));
  if (f('note')) lines.push('Ghi chú: ' + f('note'));
  var text = lines.join('\n');
  try { navigator.clipboard.writeText(text); } catch (e) {
    var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); } catch (e2) {} t.remove();
  }
  window.open('https://zalo.me/0383858887', '_blank', 'noopener');
  var ok = form && form.querySelector('.kc-form__msg--ok');
  if (ok) ok.textContent = 'Đã chép sẵn yêu cầu của bạn. Zalo của K concept vừa mở: dán vào khung chat rồi bấm gửi. Nếu Zalo chưa mở, nhắn số 0383858887.';
  return Promise.resolve(new Response(JSON.stringify({ success: true, data: {} }), { headers: { 'Content-Type': 'application/json' } }));
}

// Booking-form prefill from the link (?dich-vu=…&mau=… or &ma=…), as WordPress does on the server.
document.addEventListener('DOMContentLoaded', function () {
  var p = new URLSearchParams(location.search), svc = p.get('dich-vu'), item = p.get('ma') || p.get('mau');
  if (!svc && !item) return;
  document.querySelectorAll('form[data-kc-booking]').forEach(function (form) {
    var sel = form.querySelector('[name="service"]'), it = form.querySelector('[name="item"]');
    if (sel && svc && sel.querySelector('option[value="' + svc.replace(/[^a-z-]/g, '') + '"]')) {
      sel.value = svc; sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (it && item) it.value = item;
  });
});
window.kcPreviewFetch = function (url, opts) {
  if (opts && String(opts.method || '').toUpperCase() === 'POST') {
    return kcZaloHandoff(opts.body);
  }
  var u = new URL(url, location.href), p = u.searchParams;
  if (p.get('action') === 'kc_products') {
    url = '/kc-data/products-' + p.get('post') + '-' + p.get('widget') + '-' + (p.get('cat') || 'all') + '-' + p.get('page') + '.json';
  }
  return fetch(url, opts);
};
