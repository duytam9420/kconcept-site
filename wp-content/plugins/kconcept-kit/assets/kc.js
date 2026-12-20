/* K concept Kit — front-end behaviour for the custom Elementor widgets (no dependencies). */
(function () {
	'use strict';

	var ajaxUrl = (window.KCKit && window.KCKit.ajax) || '/wp-admin/admin-ajax.php';

	function setActive(tabs, btn) {
		tabs.forEach(function (t) {
			var on = t === btn;
			t.classList.toggle('is-active', on);
			t.setAttribute('aria-pressed', on ? 'true' : 'false');
		});
	}

	/* ---------- Lưới concept: client-side filter ---------- */
	function initConceptGrid(root) {
		if (root.dataset.kcReady) return;
		root.dataset.kcReady = '1';
		var tabs = Array.prototype.slice.call(root.querySelectorAll('.kc-tab'));
		var items = Array.prototype.slice.call(root.querySelectorAll('.kc-item'));
		tabs.forEach(function (btn) {
			btn.addEventListener('click', function () {
				var f = btn.getAttribute('data-filter');
				setActive(tabs, btn);
				items.forEach(function (it) {
					it.hidden = !(f === '*' || it.getAttribute('data-group') === f);
				});
			});
		});
	}

	/* ---------- Lưới trang phục: AJAX filter + load more ---------- */
	function initProductGrid(root) {
		if (root.dataset.kcReady) return;
		root.dataset.kcReady = '1';
		var grid = root.querySelector('.kc-grid');
		var more = root.querySelector('.kc-more__button');
		var count = root.querySelector('.kc-more__count');
		var tabs = Array.prototype.slice.call(root.querySelectorAll('.kc-tab'));
		var counterTpl = root.getAttribute('data-counter') || '';
		var busy = false;

		function load(cat, page, append) {
			if (busy) return;
			busy = true;
			root.classList.add('is-loading');
			if (more) more.disabled = true;
			var url = ajaxUrl + '?action=kc_products&post=' + encodeURIComponent(root.dataset.post) +
				'&widget=' + encodeURIComponent(root.dataset.widget) + '&cat=' + encodeURIComponent(cat) + '&page=' + page;
			(window.kcPreviewFetch || fetch)(url, { credentials: 'same-origin' })
				.then(function (r) { return r.json(); })
				.then(function (res) {
					if (!res || !res.success) throw new Error('load failed');
					var d = res.data;
					if (append) grid.insertAdjacentHTML('beforeend', d.html);
					else grid.innerHTML = d.html;
					root.dataset.page = String(d.page);
					root.dataset.cat = cat;
					if (more) more.hidden = !d.has_more;
					if (count && counterTpl) count.textContent = counterTpl.replace('{shown}', d.shown).replace('{total}', d.total);
				})
				.catch(function () {
					if (count) count.textContent = 'Chưa tải được, vui lòng thử lại.';
				})
				.then(function () {
					busy = false;
					root.classList.remove('is-loading');
					if (more) more.disabled = false;
				});
		}

		tabs.forEach(function (btn) {
			btn.addEventListener('click', function () {
				var cat = btn.getAttribute('data-cat') || '';
				setActive(tabs, btn);
				load(cat, 1, false);
				try {
					var u = new URL(window.location.href);
					if (cat) u.searchParams.set('danh-muc', cat); else u.searchParams.delete('danh-muc');
					window.history.replaceState(null, '', u.toString());
				} catch (e) {}
			});
		});
		if (more) {
			more.addEventListener('click', function () {
				load(root.dataset.cat || '', (parseInt(root.dataset.page, 10) || 1) + 1, true);
			});
		}
	}

	/* ---------- Form đặt lịch ---------- */
	function initBookingForm(form) {
		if (form.dataset.kcReady) return;
		form.dataset.kcReady = '1';
		var service = form.querySelector('[name="service"]');
		var ret = form.querySelector('[data-field="date_return"]');
		var retInput = form.querySelector('[name="date_return"]');
		var dateLabel = form.querySelector('[data-field="date"] .kc-form__label');
		var dateInput = form.querySelector('[name="date"]');
		var ok = form.querySelector('.kc-form__msg--ok');
		var err = form.querySelector('.kc-form__msg--err');
		var submit = form.querySelector('.kc-form__submit');
		var source = form.querySelector('[name="source"]');
		if (source) source.value = window.location.href.split('#')[0];

		function syncService() {
			var rent = service && service.value === 'thue-do';
			if (ret) ret.hidden = !rent;
			if (retInput) retInput.disabled = !rent;
			if (dateLabel && dateLabel.firstChild) {
				dateLabel.firstChild.nodeValue = (rent ? form.dataset.labelPick : form.dataset.labelDate) + (dateLabel.querySelector('.kc-req') ? ' ' : '');
			}
		}
		if (service) service.addEventListener('change', syncService);
		syncService();
		if (dateInput && retInput) {
			dateInput.addEventListener('change', function () { retInput.min = dateInput.value || retInput.min; });
		}

		function clearErrors() {
			form.querySelectorAll('.kc-form__field').forEach(function (f) {
				f.classList.remove('is-invalid');
				var e = f.querySelector('.kc-form__error');
				if (e) { e.hidden = true; e.textContent = ''; }
			});
			err.hidden = true;
		}

		function showErrors(fields) {
			var first = null;
			Object.keys(fields || {}).forEach(function (k) {
				var f = form.querySelector('[data-field="' + k + '"]');
				if (!f) return;
				f.classList.add('is-invalid');
				var e = f.querySelector('.kc-form__error');
				if (e) { e.textContent = fields[k]; e.hidden = false; }
				if (!first) first = f;
			});
			if (first) {
				var input = first.querySelector('input, select, textarea');
				if (input) input.focus({ preventScroll: true });
				first.scrollIntoView({ block: 'center', behavior: 'smooth' });
			}
		}

		form.addEventListener('submit', function (ev) {
			ev.preventDefault();
			clearErrors();
			var label = submit.textContent;
			submit.disabled = true;
			submit.textContent = form.dataset.sending || label;
			var body = new FormData(form);
			(window.kcPreviewFetch || fetch)(ajaxUrl, { method: 'POST', body: body, credentials: 'same-origin' })
				.then(function (r) { return r.json().catch(function () { return { success: false, data: {} }; }); })
				.then(function (res) {
					if (res && res.success) {
						form.classList.add('is-sent');
						ok.hidden = false;
						ok.scrollIntoView({ block: 'center', behavior: 'smooth' });
						form.dispatchEvent(new CustomEvent('kc:booking-sent', { bubbles: true, detail: res.data }));
						return;
					}
					var d = (res && res.data) || {};
					err.textContent = d.message || form.dataset.error;
					err.hidden = false;
					showErrors(d.fields);
				})
				.catch(function () {
					err.textContent = form.dataset.error;
					err.hidden = false;
				})
				.then(function () {
					submit.disabled = false;
					submit.textContent = label;
				});
		});
	}

	/* ---------- sticky header shadow ---------- */
	function initSticky() {
		var head = document.querySelector('#masthead');
		if (!head || !head.querySelector('.kc-sticky-yes')) return;
		var on = false;
		function check() {
			var y = window.scrollY > 8;
			if (y !== on) { on = y; head.classList.toggle('kc-is-stuck', on); }
		}
		window.addEventListener('scroll', check, { passive: true });
		check();
	}

	function initAll(scope) {
		scope = scope || document;
		scope.querySelectorAll('.kc-concept-grid').forEach(initConceptGrid);
		scope.querySelectorAll('[data-kc-products]').forEach(initProductGrid);
		scope.querySelectorAll('[data-kc-booking]').forEach(initBookingForm);
	}

	/* ---------- Bảng giá: concept chip opens a full-screen frame with every photo; a photo opens Elementor's lightbox ---------- */
	var openFrame = null, openChip = null;
	function lightboxOpen() {
		var lb = document.querySelector('.elementor-lightbox'); // position: fixed, so offsetParent is always null
		return !!(lb && getComputedStyle(lb).display !== 'none' && lb.getClientRects().length > 0);
	}
	/* "Mở ống kính": a six-blade aperture opens from the clicked concept name over the blurred page. */
	var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	function irisFrames(cx, cy, R, steps) {
		var out = [];
		for (var n = 0; n <= steps; n++) {
			var t = n / steps, r = R * t, rot = (-60 * (1 - t) - 90) * Math.PI / 180, pts = [];
			for (var k = 0; k < 6; k++) {
				var a = rot + k * Math.PI / 3;
				pts.push((cx + r * Math.cos(a)).toFixed(1) + 'px ' + (cy + r * Math.sin(a)).toFixed(1) + 'px');
			}
			out.push({ clipPath: 'polygon(' + pts.join(',') + ')', offset: t });
		}
		return out;
	}
	function iris(frame, chip, opening) {
		if (reduceMotion || frame.getAttribute('data-kc-fx') !== 'lens' || !frame.animate) return null;
		var b = chip.getBoundingClientRect(), w = window.innerWidth, h = window.innerHeight;
		var cx = Math.min(Math.max(b.left + b.width / 2, 0), w), cy = Math.min(Math.max(b.top + b.height / 2, 0), h);
		var R = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.25;
		var kf = irisFrames(cx, cy, R, 18);
		if (!opening) kf = kf.reverse().map(function (f, i, a) { return { clipPath: f.clipPath, offset: i / (a.length - 1) }; });
		var ms = +frame.getAttribute('data-kc-fx-ms') || 900;
		frame.style.setProperty('--kc-cx', cx + 'px');
		frame.style.setProperty('--kc-cy', cy + 'px');
		frame.style.setProperty('--kc-ms', ms + 'ms');
		frame.classList.toggle('is-opening', opening);
		return frame.animate(kf, { duration: opening ? ms : ms * 0.6, easing: opening ? 'cubic-bezier(.7,0,.25,1)' : 'cubic-bezier(.6,0,.8,.3)' });
	}
	function closeFrame(fromHistory) {
		if (!openFrame) return;
		var frame = openFrame, anim = openChip ? iris(frame, openChip, false) : null;
		var done = function () { frame.hidden = true; frame.classList.remove('is-opening'); };
		if (anim) anim.onfinish = done; else done();
		document.documentElement.classList.remove('kc-cgal-open');
		var chip = openChip;
		openFrame = openChip = null;
		if (!fromHistory && history.state && history.state.kcGallery) history.back();
		if (chip) chip.focus({ preventScroll: true });
	}
	function openFrameFor(chip) {
		var frame = document.getElementById(chip.getAttribute('data-kc-gallery'));
		if (!frame) return false;
		closeFrame(true);
		frame.hidden = false;
		frame.scrollTop = 0;
		document.documentElement.classList.add('kc-cgal-open');
		openFrame = frame; openChip = chip;
		var anim = iris(frame, chip, true);
		if (anim) anim.onfinish = function () { frame.classList.remove('is-opening'); };
		try { history.pushState({ kcGallery: frame.id }, ''); } catch (err) { /* ignore */ }
		var btn = frame.querySelector('[data-kc-close]');
		if (btn) btn.focus({ preventScroll: true });
		return true;
	}
	document.addEventListener('click', function (e) {
		if (e.defaultPrevented || e.button !== 0) return;
		var close = e.target.closest && e.target.closest('[data-kc-close]');
		if (close && openFrame && openFrame.contains(close)) { e.preventDefault(); closeFrame(); return; }
		// A click on the empty space around the photos (the page showing on both sides) closes the frame too.
		if (openFrame && (e.target === openFrame || e.target === openFrame.firstElementChild)) { closeFrame(); return; }
		if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		var chip = e.target.closest && e.target.closest('a[data-kc-gallery]');
		if (chip && openFrameFor(chip)) e.preventDefault(); // without the frame the chip just opens the concept page
	});
	// Capture on window: runs before Elementor's own Escape handler closes its lightbox, so one Escape closes one layer.
	window.addEventListener('keydown', function (e) {
		if (e.key === 'Escape' && openFrame && !lightboxOpen()) closeFrame();
	}, true);
	// Phone "Back": closes the enlarged photo first, then the frame, and stays on the price page.
	window.addEventListener('popstate', function () {
		if (!openFrame) return;
		if (lightboxOpen()) {
			var x = document.querySelector('.elementor-lightbox .dialog-lightbox-close-button, .elementor-lightbox .dialog-close-button');
			if (x) x.click();
			try { history.pushState({ kcGallery: openFrame.id }, ''); } catch (err) { /* ignore */ }
			return;
		}
		closeFrame(true);
	});

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { initAll(); initSticky(); });
	else { initAll(); initSticky(); }

	// Elementor editor preview re-renders widgets: re-bind them.
	window.addEventListener('elementor/frontend/init', function () {
		if (!window.elementorFrontend || !window.elementorFrontend.hooks) return;
		['kc-concept-grid', 'kc-product-grid', 'kc-booking-form'].forEach(function (name) {
			window.elementorFrontend.hooks.addAction('frontend/element_ready/' + name + '.default', function ($el) {
				initAll($el[0]);
			});
		});
	});
})();

/* Màn chờ có logo: page loader (only if the page is slow) + logo placeholder on photos still loading. */
( function () {
	var b = document.body;
	if ( ! b ) return;
	function done() { b.classList.add( 'kc-loaded' ); }
	if ( document.readyState === 'complete' ) done(); else { window.addEventListener( 'load', done ); setTimeout( done, 4000 ); }
	window.addEventListener( 'pageshow', function () { b.classList.remove( 'kc-leaving' ); done(); } );

	if ( b.classList.contains( 'kc-pl-on' ) ) {
		document.addEventListener( 'click', function ( e ) {
			var a = e.target.closest && e.target.closest( 'a[href]' );
			if ( ! a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank' || a.hasAttribute( 'download' ) ) return;
			var u;
			try { u = new URL( a.href, location.href ); } catch ( err ) { return; }
			if ( u.origin !== location.origin || ( u.pathname === location.pathname && u.search === location.search ) ) return;
			if ( /\.(jpe?g|png|webp|gif|svg|pdf|zip)$/i.test( u.pathname ) ) return;
			// Wait for every click handler (lightbox, concept photo frame) — they cancel the click when they handle it.
			setTimeout( function () { if ( ! e.defaultPrevented ) b.classList.add( 'kc-leaving' ); }, 0 );
		} );
	}

	if ( b.classList.contains( 'kc-ph-on' ) ) {
		var imgs = document.querySelectorAll( '.elementor img' );
		Array.prototype.forEach.call( imgs, function ( img ) {
			if ( img.closest( '[data-elementor-type="header"],[data-elementor-type="footer"],.elementor-lightbox,.kc-loader' ) ) return;
			if ( img.complete && img.naturalWidth ) return;
			var w = parseInt( img.getAttribute( 'width' ) || '0', 10 );
			if ( w && w < 80 ) return;
			img.classList.add( 'kc-img-wait' );
			img.addEventListener( 'load', function () { img.classList.remove( 'kc-img-wait' ); img.classList.add( 'kc-img-in' ); }, { once: true } );
			img.addEventListener( 'error', function () { img.classList.remove( 'kc-img-wait' ); }, { once: true } );
		} );
	}
} )();
