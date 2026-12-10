import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  UserRound,
} from 'lucide-react';
import type { User } from '../data';
import { Logo } from '../components/ui';
import { activateAccount, completePasswordReset, login, requestPasswordReset } from '../api';

type Props = { onLogin: (u: User) => void | Promise<void> };

export default function Login({ onLogin }: Props) {
  const [mode, setMode] = useState<'login' | 'request-reset' | 'reset' | 'activate'>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('token') && params.get('mode') === 'activate' ? 'activate'
      : params.get('token') && params.get('mode') === 'reset' ? 'reset' : 'login';
  });
  const [token] = useState(() => new URLSearchParams(window.location.search).get('token') ?? '');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      if (mode === 'request-reset') {
        const result = await requestPasswordReset(username.trim());
        setMessage(result.message);
      } else if (mode === 'reset' || mode === 'activate') {
        if (password.length < 8) throw new Error('Mật khẩu cần có ít nhất 8 ký tự');
        if (password !== confirmPassword) throw new Error('Mật khẩu xác nhận không khớp');
        const complete = mode === 'activate' ? activateAccount : completePasswordReset;
        const result = await complete(token, password);
        window.history.replaceState(null, '', window.location.pathname);
        setMode('login');
        setPassword('');
        setConfirmPassword('');
        setMessage(result.message);
      } else {
        await onLogin(await login(username.trim(), password));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đăng nhập');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-[#e6f0fa] px-6">
      {/* Soft medical-cross pattern */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.5]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 15% 20%, rgba(0,86,179,0.12), transparent 40%), radial-gradient(circle at 85% 80%, rgba(0,86,179,0.10), transparent 45%)',
        }}
      />
      <div className="relative w-full max-w-[420px]">
        <div className="mb-7 flex flex-col items-center text-center">
          <Logo size={56} />
          <h1 className="mt-4 text-[22px] font-bold tracking-tight text-ink">
            Hệ thống Xếp hàng Thông minh
          </h1>
          <p className="mt-1 text-[14px] text-muted">
            Bệnh viện Đa khoa Trung tâm · Cổng nhân viên
          </p>
        </div>

        <form
          onSubmit={submit}
          className="rounded-2xl border border-white bg-white p-7 shadow-xl shadow-[#0056b3]/10"
        >
          <h2 className="text-[17px] font-bold text-ink">
            {mode === 'request-reset' ? 'Khôi phục mật khẩu' : mode === 'activate' ? 'Kích hoạt tài khoản' : mode === 'reset' ? 'Đặt mật khẩu mới' : 'Đăng nhập'}
          </h2>
          <p className="mt-1 text-[13px] text-muted">
            {mode === 'request-reset'
              ? 'Nhập email hoặc số điện thoại đã đăng ký để nhận hướng dẫn.'
              : mode === 'activate'
                ? 'Tạo mật khẩu để kích hoạt tài khoản nhân viên.'
                : mode === 'reset'
                  ? 'Liên kết chỉ dùng một lần và có thời hạn.'
                  : 'Sử dụng tài khoản được cấp bởi phòng Công nghệ thông tin.'}
          </p>

          {message && <div role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[13px] font-medium text-emerald-800">{message}</div>}
          {error && (
            <div className="animate-fade-in mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-[13px] font-medium text-red-700">
              <AlertCircle size={16} className="mt-0.5 shrink-0" /> {error}
            </div>
          )}

          {(mode === 'login' || mode === 'request-reset') && <label className="mt-5 block">
            <span className="text-[13px] font-semibold text-slate-700">
              {mode === 'login' ? 'Thông tin đăng nhập' : 'Email hoặc số điện thoại'}
            </span>
            <span className="mt-1.5 flex h-12 items-center gap-2 rounded-lg border border-line px-3 focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/15">
              <UserRound size={17} className="text-slate-400" />
              <input
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={mode === 'login' ? 'Username, email hoặc số điện thoại' : 'Email hoặc số điện thoại đã đăng ký'}
                autoComplete="username"
                className="w-full bg-transparent text-[15px] outline-none placeholder:text-slate-400"
              />
            </span>
          </label>}

          {(mode === 'login' || mode === 'reset' || mode === 'activate') && <label className="mt-4 block">
            <span className="text-[13px] font-semibold text-slate-700">
              {mode === 'login' ? 'Mật khẩu' : 'Mật khẩu mới'}
            </span>
            <span className="mt-1.5 flex h-12 items-center gap-2 rounded-lg border border-line px-3 focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/15">
              <Lock size={17} className="text-slate-400" />
              <input
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'login' ? '***' : 'Tối thiểu 8 ký tự'}
                autoComplete="current-password"
                className="w-full bg-transparent text-[15px] outline-none placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="grid size-9 place-items-center rounded-md text-slate-400 hover:text-ink"
              >
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
          </label>}

          {(mode === 'reset' || mode === 'activate') && <label className="mt-4 block">
            <span className="text-[13px] font-semibold text-slate-700">Xác nhận mật khẩu</span>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              className="mt-1.5 h-12 w-full rounded-lg border border-line px-3 text-[15px] outline-none focus:border-brand focus:ring-3 focus:ring-brand/15"
            />
          </label>}

          <button
            type="submit"
            disabled={loading}
            className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand text-[15px] font-semibold text-white shadow-sm hover:bg-brand-dark active:scale-[0.99] disabled:cursor-wait disabled:opacity-70"
          >
            <LogIn size={18} /> {loading ? 'Đang xử lý…' : mode === 'request-reset' ? 'Gửi hướng dẫn' : mode === 'reset' ? 'Đặt lại mật khẩu' : mode === 'activate' ? 'Kích hoạt tài khoản' : 'Đăng nhập'}
          </button>
          {mode === 'login' ? (
            <button type="button" className="mt-3 w-full text-center text-[13px] font-semibold text-brand hover:underline" onClick={() => { setMode('request-reset'); setError(null); setMessage(null); }}>
              Quên mật khẩu?
            </button>
          ) : (
            <button type="button" className="mt-3 w-full text-center text-[13px] font-semibold text-brand hover:underline" onClick={() => { setMode('login'); setError(null); setMessage(null); }}>
              Quay lại đăng nhập
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
