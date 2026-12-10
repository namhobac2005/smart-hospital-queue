import { useEffect, useRef, useState } from 'react';
import {
  type Patient,
  type Room,
  type User,
} from './data';
import {
  clearSession,
  autoCallNext,
  callNext,
  getCurrentUser,
  getStaffUsers,
  getWorkspace,
  prioritizeEntry,
  transferQueueEntry,
  type PriorityReason,
  requestStaffCredentialReset,
  saveStaffUser,
  saveMedicalRecord,
  setStaffUserStatus,
  setQueueStatus,
  updateEntry,
} from './api';
import Login from './pages/Login';
import NurseDashboard from './pages/NurseDashboard';
import OpsDashboard from './pages/OpsDashboard';
import Accounts from './pages/Accounts';
import DoctorWorkspace from './pages/DoctorWorkspace';
import Sidebar, { pagesFor, type Page } from './components/Sidebar';
import Overview from './pages/admin/Overview';
import Analytics from './pages/admin/Analytics';
import Resources from './pages/admin/Resources';
import Roles from './pages/admin/Roles';
import Config from './pages/admin/Config';
import AuditLog from './pages/admin/AuditLog';
import { useAdminStore, type AdminPageProps } from './admin/store';
import { Toast } from './components/ui';

export default function App() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [sessionName, setSessionName] = useState<string | null>(null);
  const [page, setPage] = useState<Page>('ops');
  const [toast, setToast] = useState<string | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const autoCallRetryAfter = useRef(new Map<string, number>());
  const user = users.find((u) => u.username === sessionName) ?? null;

  const hydrate = async (loggedInUser: User) => {
    const [workspace, staffUsers] = await Promise.all([getWorkspace(), getStaffUsers()]);
    setRooms(workspace);
    setUsers(staffUsers);
    const currentUser = staffUsers.find((item) => item.username === loggedInUser.username) ?? loggedInUser;
    setSessionName(currentUser.username);
    setPage(currentUser.role === 'admin' ? 'overview' : 'ops');
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('token') && (params.get('mode') === 'reset' || params.get('mode') === 'activate')) {
      clearSession();
      setCheckingSession(false);
      return;
    }
    if (!localStorage.getItem('hospital.staff.token')) {
      setCheckingSession(false);
      return;
    }
    getCurrentUser()
      .then(hydrate)
      .catch(() => clearSession())
      .finally(() => setCheckingSession(false));
  }, []);

  useEffect(() => {
    if (!sessionName) return;
    const refresh = () => getWorkspace().then(setRooms).catch((error: unknown) => {
      setToast(error instanceof Error ? error.message : 'Không thể cập nhật hàng đợi');
    });
    const timer = window.setInterval(refresh, 8000);
    return () => window.clearInterval(timer);
  }, [sessionName]);

  useEffect(() => {
    if (!user || !['doctor', 'nurse'].includes(user.role)) return;
    const room = rooms.find((item) => item.id === user.room);
    if (
      !room?.queueId ||
      room.closed ||
      room.paused ||
      room.patients.some((patient) => patient.status === 'called' || patient.status === 'inroom') ||
      !room.patients.some((patient) => patient.status === 'waiting') ||
      Date.now() < (autoCallRetryAfter.current.get(room.id) ?? 0)
    ) return;

    const roomId = room.id;
    autoCallRetryAfter.current.set(roomId, Date.now() + 8000);
    void autoCallNext(room.queueId)
      .then(() => getWorkspace().then(setRooms))
      .catch((error: unknown) => {
        if (!(error instanceof Error) || !error.message.includes('Hàng đợi đang trống'))
          setToast(error instanceof Error ? error.message : 'Không thể tự động gọi bệnh nhân tiếp theo');
        void getWorkspace().then(setRooms).catch(() => undefined);
      });
  }, [rooms, user]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const admin = useAdminStore(user, setToast);

  const updateRoom = (id: string, fn: (r: Room) => Room) => {
    const before = rooms.find((room) => room.id === id);
    if (!before) return;
    const after = fn(before);
    setRooms((rs) => rs.map((room) => (room.id === id ? after : room)));

    const actionByStatus: Partial<Record<Patient['status'], 'call' | 'start' | 'complete' | 'skip' | 'requeue'>> = {
      called: 'call',
      inroom: 'start',
      done: 'complete',
      skipped: 'skip',
    };
    const actions = after.patients.flatMap((patient) => {
      const previous = before.patients.find((item) => item.id === patient.id);
      if (!previous) return [];
      const updates = [];
      if (previous.status !== patient.status) {
        const action = patient.status === 'waiting' && previous.status === 'skipped'
          ? 'requeue'
          : actionByStatus[patient.status];
        if (action) updates.push(updateEntry(patient.id, action));
      }
      if (JSON.stringify(previous.record ?? null) !== JSON.stringify(patient.record ?? null) && patient.record) {
        updates.push(saveMedicalRecord(patient.id, patient.record));
      }
      return updates;
    });
    actions.push(...before.patients
      .filter((patient) => !after.patients.some((item) => item.id === patient.id))
      .map((patient) => updateEntry(patient.id, 'cancel')));

    if (before.closed !== after.closed || before.paused !== after.paused) {
      const status = after.closed ? 'CLOSED' : after.paused ? 'PAUSED' : 'OPEN';
      if (before.queueId) actions.push(setQueueStatus(before.queueId, status));
    }

    if (actions.length) {
      Promise.all(actions)
        .then(() => getWorkspace().then(setRooms))
        .catch((error: unknown) => {
          setToast(error instanceof Error ? error.message : 'Không thể lưu thay đổi hàng đợi');
          void getWorkspace().then(setRooms).catch(() => undefined);
        });
    }
  };

  // Move the patient ahead of all non-urgent waiting patients (after earlier urgent ones).
  const prioritize = (roomId: string, patientId: string, reason: PriorityReason) => {
    const room = rooms.find((item) => item.id === roomId);
    const patient = room?.patients.find((item) => item.id === patientId);
    if (!room || !patient) return;
    prioritizeEntry(patient.id, reason)
      .then(() => getWorkspace().then(setRooms))
      .then(() => setToast(`Đã ưu tiên khám số ${patient.order} – ${patient.name}`))
      .catch((error: unknown) => setToast(error instanceof Error ? error.message : 'Không thể ưu tiên lượt khám'));
  };

  const callQueueNext = async (roomId: string) => {
    const room = rooms.find((item) => item.id === roomId);
    if (!room?.queueId) return;
    try {
      const called = await callNext(room.queueId);
      await getWorkspace().then(setRooms);
      setToast(`Đã gọi ${called.ticket_num} – ${called.display_name}`);
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Không thể gọi bệnh nhân tiếp theo');
      await getWorkspace().then(setRooms).catch(() => undefined);
    }
  };

  const transferPatients = async (patients: Patient[], clinicId: string, serviceTypeId: string) => {
    const movedEntries = [];
    try {
      for (const patient of patients) {
        movedEntries.push(await transferQueueEntry(patient.id, clinicId, serviceTypeId));
      }
      await getWorkspace().then(setRooms);
      setToast(`Đã chuyển ${movedEntries.length} bệnh nhân · số mới ${movedEntries.map((entry) => entry.ticket_num).join(', ')}`);
    } catch (error) {
      await getWorkspace().then(setRooms).catch(() => undefined);
      const message = error instanceof Error ? error.message : 'Không thể chuyển bệnh nhân';
      if (movedEntries.length) setToast(`Đã chuyển ${movedEntries.length}/${patients.length} bệnh nhân; ${message}`);
      throw new Error(movedEntries.length ? `Đã chuyển ${movedEntries.length}/${patients.length} lượt. ${message}` : message);
    }
  };

  const toggleClosed = (roomId: string) => {
    const r = rooms.find((x) => x.id === roomId)!;
    updateRoom(roomId, (x) => ({ ...x, closed: !x.closed }));
    setToast(
      r.closed
        ? `Đã mở lại hàng đợi ${r.short}`
        : `Đã đóng hàng đợi ${r.short}`,
    );
  };

  const saveUser = async (u: User, original?: string) => {
    try {
      await saveStaffUser(u, original);
      setUsers(await getStaffUsers());
      if (original && original === sessionName) setSessionName(u.username);
      setToast(original ? `Đã cập nhật tài khoản ${u.username}` : `Đã tạo tài khoản ${u.username}`);
    } catch (error) {
      await getStaffUsers().then(setUsers).catch(() => undefined);
      setToast(error instanceof Error ? error.message : 'Không thể lưu tài khoản');
      throw error;
    }
  };

  if (checkingSession)
    return <div className="grid min-h-screen place-items-center text-muted">Đang khôi phục phiên đăng nhập…</div>;

  if (!user)
    return (
      <>
        <Login
          onLogin={hydrate}
        />
        <Toast message={toast} />
      </>
    );

  const logout = () => {
    clearSession();
    setSessionName(null);
    setRooms([]);
    setUsers([]);
  };

  if (user.role === 'doctor') {
    const room = rooms.find((r) => r.id === user.room);
    if (!room) return <div className="grid min-h-screen place-items-center text-muted">Tài khoản bác sĩ chưa được gán phòng khám trong cơ sở dữ liệu.</div>;
    return (
      <>
        <DoctorWorkspace
          user={user}
          room={room}
          nurses={users.filter(
            (u) =>
              u.role === 'nurse' && u.room === room.id && u.status === 'active',
          )}
          onUpdateRoom={updateRoom}
          onRefreshWorkspace={() => getWorkspace().then(setRooms)}
          notify={setToast}
          onLogout={logout}
        />
        <Toast message={toast} position="top" />
      </>
    );
  }

  if (user.role === 'nurse') {
    const room = rooms.find((r) => r.id === user.room);
    if (!room) return <div className="grid min-h-screen place-items-center text-muted">Tài khoản điều dưỡng chưa có phân công phòng khám trong cơ sở dữ liệu.</div>;
    return (
      <>
        <NurseDashboard
          user={user}
          room={room}
          onUpdateRoom={updateRoom}
          onToggleClosed={toggleClosed}
          onCallNext={callQueueNext}
          notify={setToast}
          onLogout={logout}
        />
        <Toast message={toast} />
      </>
    );
  }

  if (!rooms.length)
    return <div className="grid min-h-screen place-items-center text-muted">Cơ sở dữ liệu chưa có phòng khám đang hoạt động.</div>;

  const allowed = pagesFor(user);
  const current: Page = allowed.includes(page) ? page : allowed[0];

  const pageProps: AdminPageProps = {
    user,
    users,
    store: admin,
    roomIds: rooms.map((r) => r.id),
    notify: setToast,
    onLogout: logout,
    onNavigate: setPage,
  };

  const setStatus = async (
    username: string,
    status: User['status'],
    reason: string,
  ) => {
    const target = users.find((item) => item.username === username);
    if (!target?.id) throw new Error('Không tìm thấy mã tài khoản');
    await setStaffUserStatus(target.id, status === 'locked' ? 'INACTIVE' : 'ACTIVE', reason);
    setUsers(await getStaffUsers());
    setToast(status === 'locked' ? `Đã khóa tài khoản ${username}` : `Đã mở khóa tài khoản ${username}`);
  };

  return (
    <div className="flex min-h-screen min-w-[1280px]">
      <Sidebar
        user={user}
        page={current}
        onNavigate={setPage}
        onLogout={logout}
      />
      {current === 'ops' && (
        <OpsDashboard
          rooms={rooms}
          users={users}
          onPrioritize={prioritize}
          onTransfer={transferPatients}
          onUpdateRoom={updateRoom}
          notify={setToast}
        />
      )}
      {current === 'overview' && <Overview {...pageProps} />}
      {current === 'analytics' && <Analytics {...pageProps} />}
      {current === 'resources' && <Resources {...pageProps} />}
      {current === 'roles' && <Roles {...pageProps} />}
      {current === 'config' && <Config {...pageProps} />}
      {current === 'audit' && <AuditLog {...pageProps} />}
      {current === 'accounts' && (
        <Accounts
          {...pageProps}
          rooms={rooms}
          onSave={saveUser}
          onSetStatus={setStatus}
          onCredentialReset={async (name, channel, revoke) => {
            const target = users.find((item) => item.username === name);
            if (!target?.id) throw new Error('Không tìm thấy mã tài khoản');
            await requestStaffCredentialReset(target.id, channel, revoke);
            setToast(`Đã gửi yêu cầu khôi phục truy cập cho ${name}`);
          }}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}
