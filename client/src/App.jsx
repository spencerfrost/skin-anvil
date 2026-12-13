import OverlayScrollbar from './components/OverlayScrollbar';
import ToastProvider from './components/ToastProvider';
import SkinAnvil from './pages/SkinAnvil';

function App() {
  return (
    <div className="App">
      <ToastProvider>
        <SkinAnvil />
      </ToastProvider>
      <OverlayScrollbar />
    </div>
  );
}

export default App;
