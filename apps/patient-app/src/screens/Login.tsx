import { useId, useState, type FormEvent, type ReactNode, type Ref } from 'react'
import { CircleAlert, Eye, EyeOff, Loader2, Phone } from 'lucide-react'
import { Button, HospitalMark, cx } from '../ui'
import { completePasswordReset, login, registerPatient, requestPasswordReset, type PatientProfile } from '../api'

function FloatingInput({
  label,
  value,
  onChange,
  type = 'text',
  autoComplete,
  trailing,
  invalid,
  inputRef,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
  autoComplete?: string
  trailing?: ReactNode
  invalid?: boolean
  inputRef?: Ref<HTMLInputElement>
}) {
  const id = useId()
  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={id}
        type={type}
        value={value}
        placeholder=" "
        autoComplete={autoComplete}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)}
        className={cx(
          'peer block h-[68px] w-full rounded-2xl border-2 bg-white px-4 pt-6 pb-1.5 text-lg font-medium text-ink outline-none transition',
          'focus:border-brand-700 focus:shadow-[0_0_0_4px_rgba(11,93,97,0.15)]',
          invalid ? 'border-bad' : 'border-line',
          !!trailing && 'pr-16',
        )}
      />
      <label
        htmlFor={id}
        className={cx(
          'pointer-events-none absolute left-4 top-2.5 origin-left text-base font-medium transition-all',
          'peer-placeholder-shown:top-1/2 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:text-lg',
          'peer-focus:top-2.5 peer-focus:translate-y-0 peer-focus:text-base peer-focus:text-brand-800',
          invalid ? 'text-bad' : 'text-ink-2',
        )}
      >
        {label}
      </label>
      {trailing && <div className="absolute top-1/2 right-2 -translate-y-1/2">{trailing}</div>}
    </div>
  )
}

export default function Login({ onLogin }: { onLogin: (profile: PatientProfile) => void | Promise<void> }) {
  const [mode, setMode] = useState<'login' | 'register' | 'request-reset' | 'reset-complete'>(() => {
    const params = new URLSearchParams(window.location.search)
    return params.get('mode') === 'reset' && params.has('token') ? 'reset-complete' : 'login'
  })
  const [resetToken] = useState(() => new URLSearchParams(window.location.search).get('token') ?? '')
  const [user, setUser] = useState('')
  const [pass, setPass] = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [patientCode, setPatientCode] = useState('')
  const [nationalId, setNationalId] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (mode === 'request-reset' && !user.trim()) {
      setError('Nhập email, số điện thoại hoặc tên đăng nhập đã đăng ký.')
      return
    }
    if (mode === 'reset-complete' && pass.length < 8) {
      setError('Mật khẩu mới cần có ít nhất 8 ký tự.')
      return
    }
    if (mode === 'reset-complete' && pass !== confirmPass) {
      setError('Mật khẩu xác nhận không khớp.')
      return
    }
    if (mode === 'register' && (!patientCode.trim() || !nationalId.trim() || !user.trim() || !pass || !confirmPass)) {
      setError('Vui lòng nhập đủ mã hồ sơ, CCCD, tên đăng nhập và mật khẩu.')
      return
    }
    if (mode === 'login' && (!user.trim() || !pass)) {
      setError('Vui lòng nhập thông tin đăng nhập và mật khẩu.')
      return
    }
    if (mode === 'register' && pass !== confirmPass) {
      setError('Mật khẩu xác nhận không khớp.')
      return
    }
    setError('')
    setMessage('')
    setLoading(true)
    try {
      if (mode === 'request-reset') {
        const result = await requestPasswordReset(user.trim())
        setMessage(result.message)
      } else if (mode === 'reset-complete') {
        const result = await completePasswordReset(resetToken, pass)
        window.history.replaceState(null, '', window.location.pathname)
        setMode('login')
        setPass('')
        setConfirmPass('')
        setMessage(result.message)
      } else {
        const profile = mode === 'login'
          ? await login(user.trim(), pass)
          : await registerPatient({
            patientCode: patientCode.trim(),
            nationalId: nationalId.trim(),
            username: user.trim(),
            email: email.trim() || undefined,
            phone: phone.trim() || undefined,
            password: pass,
          })
        await onLogin(profile)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đăng nhập')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex h-full flex-col overflow-y-auto bg-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(120%_90%_at_50%_0%,#d7eeec_0%,rgba(234,245,244,0.6)_45%,rgba(255,255,255,0)_75%)]"
      />
      <div className="relative flex flex-1 flex-col px-6 pt-12 pb-8">
        <div className="flex flex-col items-center text-center">
          <HospitalMark size={92} className="drop-shadow-[0_12px_20px_rgba(6,63,66,0.25)]" />
          <p className="mt-5 text-base font-semibold tracking-[0.12em] text-brand-800 uppercase">Smart Hospital</p>
          <h1 className="mt-1 text-[28px] leading-tight font-bold text-ink">Bệnh viện Thông Minh</h1>
          <p className="mt-2 max-w-[18rem] text-base text-ink-2">
            {mode === 'login'
              ? 'Theo dõi lượt khám của bạn theo thời gian thực'
              : mode === 'register'
                ? 'Kích hoạt tài khoản từ hồ sơ bệnh nhân đã có'
                : mode === 'request-reset'
                  ? 'Nhận hướng dẫn đặt lại mật khẩu qua thông tin liên hệ đã đăng ký'
                  : 'Liên kết đặt lại mật khẩu chỉ dùng một lần và có thời hạn'}
          </p>
        </div>

        <form onSubmit={submit} noValidate className="mt-9 flex flex-col gap-4">
          {message && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-base font-medium text-emerald-800">{message}</p>}
          {mode === 'register' && (
            <>
              <FloatingInput
                label="Mã hồ sơ bệnh nhân"
                value={patientCode}
                onChange={setPatientCode}
                autoComplete="off"
                invalid={!!error}
              />
              <FloatingInput
                label="Số CCCD"
                value={nationalId}
                onChange={setNationalId}
                autoComplete="off"
                invalid={!!error}
              />
            </>
          )}
          {(mode === 'login' || mode === 'register' || mode === 'request-reset') && <FloatingInput
            label={mode === 'login' ? 'Tên đăng nhập / Email / SĐT' : mode === 'register' ? 'Tạo tên đăng nhập' : 'Email, số điện thoại hoặc tên đăng nhập'}
            value={user}
            onChange={setUser}
            autoComplete={mode === 'login' ? 'username' : mode === 'register' ? 'new-username' : 'username'}
            invalid={!!error}
          />}
          {mode === 'register' && (
            <>
              <FloatingInput label="Email (không bắt buộc)" value={email} onChange={setEmail} autoComplete="email" invalid={!!error} />
              <FloatingInput label="Số điện thoại (không bắt buộc)" value={phone} onChange={setPhone} autoComplete="tel" invalid={!!error} />
            </>
          )}
          {(mode === 'login' || mode === 'register' || mode === 'reset-complete') && <FloatingInput
            label={mode === 'login' ? 'Mật khẩu' : 'Mật khẩu mới'}
            type={show ? 'text' : 'password'}
            value={pass}
            onChange={setPass}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            invalid={!!error}
            trailing={
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                aria-pressed={show}
                className="flex size-12 items-center justify-center rounded-xl text-ink-2 hover:bg-brand-50 hover:text-brand-800"
              >
                {show ? <EyeOff size={24} aria-hidden="true" /> : <Eye size={24} aria-hidden="true" />}
              </button>
            }
          />}
          {(mode === 'register' || mode === 'reset-complete') && (
            <FloatingInput
              label="Xác nhận mật khẩu"
              type="password"
              value={confirmPass}
              onChange={setConfirmPass}
              autoComplete="new-password"
              invalid={!!error}
            />
          )}

          {error && (
            <p role="alert" className="flex gap-2 rounded-xl bg-bad-bg px-4 py-3 text-base font-medium text-bad">
              <CircleAlert size={22} className="mt-0.5 shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}

          <Button type="submit" disabled={loading}>
            {loading ? (
              <>
                <Loader2 size={22} className="animate-spin" aria-hidden="true" /> Đang xử lý…
              </>
            ) : (
              mode === 'login' ? 'Đăng nhập'
                : mode === 'register' ? 'Tạo tài khoản'
                  : mode === 'request-reset' ? 'Gửi hướng dẫn'
                    : 'Đặt lại mật khẩu'
            )}
          </Button>
        </form>

        {mode === 'login' ? (
          <>
            <button type="button" disabled={loading} onClick={() => { setMode('register'); setError(''); setMessage('') }} className="mt-4 min-h-12 text-base font-semibold text-brand-800 underline-offset-4 hover:underline disabled:opacity-50">
              Chưa có tài khoản? Đăng ký
            </button>
            <button type="button" disabled={loading} onClick={() => { setMode('request-reset'); setError(''); setMessage('') }} className="min-h-12 text-base font-semibold text-brand-800 underline-offset-4 hover:underline disabled:opacity-50">
              Quên mật khẩu?
            </button>
          </>
        ) : (
          <button type="button" disabled={loading} onClick={() => { setMode('login'); setError(''); setMessage('') }} className="mt-4 min-h-12 text-base font-semibold text-brand-800 underline-offset-4 hover:underline disabled:opacity-50">
            Quay lại đăng nhập
          </button>
        )}

        <p className="mt-auto flex items-center justify-center gap-2 pt-8 text-base text-ink-2">
          <Phone size={18} aria-hidden="true" /> Hỗ trợ 24/7: <strong className="font-semibold text-ink">1900 1234</strong>
        </p>
      </div>

    </div>
  )
}
