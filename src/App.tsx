import { Outlet, NavLink } from 'react-router-dom';
import { CrtEffect } from './components/CrtEffect';
import './App.css'


const App = () => {
  return (
    <><div className="app-wrapper">
      <nav className="navbar">
        <div className="navbar-container">
          <h1 className="navbar-logo">Ballgust</h1>
          <ul className="navbar-menu">
            <li className="navbar-item">
              <NavLink to="/" end className="navbar-link">Play</NavLink>
            </li>
            <li className="navbar-item">
              <NavLink to="/leaderboard" className="navbar-link">Leaderboard</NavLink>
            </li>
          </ul>
        </div>
      </nav>
      <main className="content-container">
        <Outlet />
      </main>
    </div><CrtEffect /></>
  )
}

export default App
