import { FormEvent, useState } from 'react';
import { Loader2, LockKeyhole } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import type { MemberName } from '../types';

const members: MemberName[] = ['Luna', 'Atlas', 'Orion', 'Vega'];

export function LoginPage() {
  const { signIn, signUp } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [memberName, setMemberName] = useState<MemberName>('Luna');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    try {
      if (mode === 'login') {
        await signIn(email, password);
        toast.success('Entrada realizada.');
      } else {
        await signUp(email, password, memberName);
        toast.success('Conta criada. Se a confirmação por e-mail estiver ativa, confirme antes de entrar.');
        setMode('login');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível autenticar.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-screen">
      <form className="login-card" onSubmit={submit}>
        <img src="/icon.svg" alt="Sistema Pstory" width="72" height="72" />
        <h1>Sistema Pstory</h1>
        <div className="segmented" role="tablist" aria-label="Modo de acesso">
          <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Entrar</button>
          <button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => setMode('signup')}>Criar conta</button>
        </div>
        <label>
          E-mail
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" />
        </label>
        <label>
          Senha
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
        </label>
        {mode === 'signup' && (
          <label>
            Integrante
            <select value={memberName} onChange={(event) => setMemberName(event.target.value as MemberName)}>
              {members.map((member) => <option key={member} value={member}>{member}</option>)}
            </select>
          </label>
        )}
        <button className="primary-button" type="submit" disabled={loading}>
          {loading ? <Loader2 className="spin" size={18} /> : <LockKeyhole size={18} />}
          <span>{mode === 'login' ? 'Entrar' : 'Criar conta'}</span>
        </button>
      </form>
    </main>
  );
}
