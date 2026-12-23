(() => {
  'use strict'
  const one = (selector, parent = document) => parent.querySelector(selector)
  const all = (selector, parent = document) => [...parent.querySelectorAll(selector)]
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

  if (location.protocol === 'file:') {
    const base = document.documentElement.dataset.base
    const folder = new URL('../', document.currentScript.src)
    for (const link of all('a[href^="' + base + '"]')) {
      const [route, fragment] = link.getAttribute('href').slice(base.length).split('#')
      link.href = new URL(route + 'index.html' + (fragment ? '#' + fragment : ''), folder).href
    }
  }

  function navigation() {
    const header = one('.header')
    const button = one('.menu-toggle')
    const nav = one('#navigation')
    const book = one('.book-link', header)
    function open(show) {
      button.setAttribute('aria-expanded', String(show))
      button.setAttribute('aria-label', show ? 'Close menu' : 'Open menu')
    }
    function close() {
      if (button.getAttribute('aria-expanded') === 'true') open(false)
    }
    function order() {
      // Keep keyboard order in sync with the two visible header layouts.
      const compact = button.offsetWidth > 0
      if (compact === (button.previousElementSibling === book)) return
      close()
      if (compact) button.before(book)
      else nav.after(book)
    }
    button.hidden = false
    header.classList.add('enhanced')
    order()
    button.addEventListener('click', event => {
      const show = button.getAttribute('aria-expanded') === 'false'
      open(show)
      if (show && event.detail === 0) one('a', nav).focus({preventScroll:true})
    })
    if ('ResizeObserver' in window) new ResizeObserver(order).observe(button)
    else window.addEventListener('resize', order)
    document.addEventListener('click', event => {
      if (!header.contains(event.target) || event.target.closest('a')) close()
    })
    document.addEventListener('focusin', event => {
      if (!nav.contains(event.target) && event.target !== button) close()
    })
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
        close()
        button.focus()
      }
    })
    const shadow = () => header.classList.toggle('raised', window.scrollY > 4)
    window.addEventListener('scroll', shadow, { passive: true })
    shadow()
  }

  function motion() {
    const ticker = one('.ticker')
    if (ticker) {
      const toggle = one('.ticker-toggle', ticker)
      function play() {
        ticker.classList.toggle('playing', !reduced.matches)
        toggle.hidden = reduced.matches
      }
      toggle.addEventListener('click', () => {
        const paused = ticker.classList.toggle('paused')
        toggle.setAttribute('aria-label', (paused ? 'Resume' : 'Pause') + ' scrolling phrases')
      })
      reduced.addEventListener('change', play)
      play()
    }
    // Nothing starts hidden. Arrivals animate only once and only when visible.
    if (reduced.matches || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        if (!reduced.matches && !entry.target.matches(':focus-within')) entry.target.classList.add('arrive')
        observer.unobserve(entry.target)
      }
    }, { rootMargin: '0px 0px -3% 0px' })
    for (const element of all('[data-reveal]')) {
      if (element.getBoundingClientRect().top >= innerHeight * .95) observer.observe(element)
    }
  }

  function eventPhotos() {
    const rail = one('.event-rail')
    if (!rail) return
    const prev = one('.event-controls .prev')
    const next = one('.event-controls .next')
    function sync() {
      prev.disabled = rail.scrollLeft <= 2
      next.disabled = rail.scrollWidth - rail.clientWidth - rail.scrollLeft <= 2
    }
    function move(direction) {
      const step = rail.children[1].offsetLeft - rail.children[0].offsetLeft
      rail.scrollBy({ left: direction * step, behavior: reduced.matches ? 'instant' : 'smooth' })
    }
    prev.addEventListener('click', () => move(-1))
    next.addEventListener('click', () => move(1))
    rail.addEventListener('scroll', sync, { passive: true })
    window.addEventListener('resize', sync)
    one('.event-controls').hidden = false
    sync()
  }

  function viewer() {
    const dialog = one('.viewer')
    if (!dialog?.showModal) return
    const stage = one('.viewer-stage', dialog)
    const title = one('#viewer-title', dialog)
    const link = one('.watch', dialog)
    const caption = one('.caption', dialog)
    const controls = one('.viewer-steps', dialog)
    const pictures = all('[data-picture]')
    let album = []
    let current = 0
    let opener

    function showPicture(index) {
      current = (index + album.length) % album.length
      const anchor = album[current]
      const full = new Image()
      full.alt = one('img', anchor).alt
      full.src = anchor.href
      title.textContent = 'Photo ' + (current + 1) + ' of ' + album.length
      caption.textContent = full.alt
      stage.replaceChildren(full)
    }

    function showVideo(anchor) {
      const frame = document.createElement('iframe')
      frame.src = 'https://www.youtube-nocookie.com/embed/' + anchor.dataset.video + '?autoplay=1&playsinline=1&rel=0'
      frame.title = anchor.dataset.title
      frame.allow = 'autoplay; encrypted-media; picture-in-picture'
      frame.allowFullscreen = true
      frame.referrerPolicy = 'strict-origin-when-cross-origin'
      link.href = anchor.href
      title.textContent = anchor.dataset.title
      stage.replaceChildren(frame)
    }
    // Keep every original YouTube link usable without scripts and in a new tab.
    for (const anchor of [...pictures, ...all('[data-video]:not([data-direct])')]) {
      anchor.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        const video = Boolean(anchor.dataset.video)
        if (video && location.protocol === 'file:') return
        event.preventDefault()
        opener = anchor
        link.hidden = !video
        caption.hidden = controls.hidden = video
        if (video) {
          showVideo(anchor)
        } else {
          album = pictures.filter(item => item.dataset.picture === anchor.dataset.picture)
          showPicture(album.indexOf(anchor))
        }
        dialog.showModal()
      })
    }
    one('.close', dialog).addEventListener('click', () => dialog.close())
    one('.prev', dialog).addEventListener('click', () => showPicture(current - 1))
    one('.next', dialog).addEventListener('click', () => showPicture(current + 1))
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close() })
    dialog.addEventListener('close', () => {
      if (dialog.open) return
      // Dropping the iframe stops playback immediately on close.
      stage.replaceChildren()
      link.removeAttribute('href')
      album = []
      opener?.focus({ preventScroll: true })
      opener = null
    })
    dialog.addEventListener('keydown', event => {
      if (album.length && ['ArrowLeft','ArrowRight'].includes(event.key)) {
        event.preventDefault()
        showPicture(current + (event.key === 'ArrowLeft' ? -1 : 1))
      }
    })
    let start
    stage.addEventListener('touchstart', event => {
      start = album.length && event.touches.length === 1 ? event.touches[0] : null
    }, { passive: true })
    stage.addEventListener('touchcancel', () => { start = null })
    stage.addEventListener('touchend', event => {
      if (!start || !album.length) return
      const dx = event.changedTouches[0].clientX - start.clientX
      const dy = event.changedTouches[0].clientY - start.clientY
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) showPicture(current + (dx < 0 ? 1 : -1))
      start = null
    }, { passive: true })
  }

  function prepareForm(form) {
    const booking = form.dataset.kind === 'booking'
    const message = one('[name="Message"]', form)
    const opener = one('.invitation', form)
    const panel = one('.draft', form)
    const title = one('h3', panel)
    const hint = one('.instructions', panel)
    const draft = one('textarea', panel)
    const copy = one('[data-copy]', panel)
    const reopen = one('[data-reopen]', panel)
    const status = one('[role=status]', panel)

    function personalize() {
      const selected = one('input[type=radio]:checked', form)
      if (!selected) return
      opener.hidden = false
      opener.textContent = selected.dataset.invite
      message.placeholder = selected.dataset.prompt
    }
    if (booking) {
      personalize()
      form.addEventListener('change', event => {
        if (event.target.type === 'radio') personalize()
      })
      window.addEventListener('pageshow', personalize)
    }
    form.addEventListener('input', event => {
      if (!event.target.name) return
      event.target.setCustomValidity('')
      panel.hidden = true
    })
    form.addEventListener('submit', event => {
      event.preventDefault()
      for (const field of all('[required]:not([type=radio])', form)) {
        field.setCustomValidity(field.value.trim() ? '' : 'Please complete this field.')
      }
      if (!form.reportValidity()) return
      const entries = Array.from(new FormData(form), ([name, value]) => [name, value.trim()])
      const fields = Object.fromEntries(entries)
      const name = [fields['First Name'],fields['Last Name']].filter(Boolean).join(' ')
      const from = fields['Organization / Church'] || name
      const topic = booking ? 'Speaking inquiry — ' + fields['Event Type'] : 'Message for Cooper'
      const subject = topic + (from ? ' — ' + from : '') + ' | Stronger Ministry'
      const details = entries.filter(([key, value]) => key !== 'Message' && value)
        .map(([key,value]) => key + ': ' + value).join('\r\n')
      const body = [opener?.textContent, fields.Message, details].filter(Boolean)
        .join('\r\n\r\n').replace(/\r?\n/g,'\r\n')
      const recipient = form.getAttribute('action') + '?subject=' + encodeURIComponent(subject)
      const mailto = recipient + '&body=' + encodeURIComponent(body)

      // Some clients silently truncate long URLs. Keep the complete draft here.
      const long = mailto.length > 1900
      one('.subject', panel).textContent = subject
      draft.value = body
      status.textContent = ''
      title.textContent = long ? 'Copy your full message' : 'Your email draft is ready'
      hint.textContent = long
        ? 'This message is too long for an email link. Copy it below, then open your email app and paste it in.'
        : 'Review and send it in your email app. If the app didn’t open, copy your message below.'
      reopen.href = long ? recipient : mailto
      panel.hidden = false
      title.focus({ preventScroll: true })
      panel.scrollIntoView({ block: 'nearest', behavior: reduced.matches ? 'instant' : 'smooth' })
      if (!long) reopen.click()
    })

    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(draft.value)
        status.textContent = 'Message copied. Paste it into your email to Cooper.'
      } catch {
        draft.focus()
        draft.select()
        draft.setSelectionRange(0,draft.value.length)
        status.textContent = 'Your message is selected. Choose Copy, then paste it into your email.'
      }
    })
  }

  navigation()
  motion()
  eventPhotos()
  viewer()
  all('form[data-kind]').forEach(prepareForm)
})()
