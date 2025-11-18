import Layout from "./Layout.jsx";

import Dashboard from "./Dashboard";

import Upload from "./Upload";

import Reconciliation from "./Reconciliation";

import Users from "./Users";

import QuickCapture from "./QuickCapture";

import Categories from "./Categories";

import Settings from "./Settings";

import MissingReceipts from "./MissingReceipts";

import { BrowserRouter as Router, Route, Routes, useLocation } from 'react-router-dom';

const PAGES = {
    
    Dashboard: Dashboard,
    
    Upload: Upload,
    
    Reconciliation: Reconciliation,
    
    Users: Users,
    
    QuickCapture: QuickCapture,
    
    Categories: Categories,
    
    Settings: Settings,
    
    MissingReceipts: MissingReceipts,
    
}

function _getCurrentPage(url) {
    if (url.endsWith('/')) {
        url = url.slice(0, -1);
    }
    let urlLastPart = url.split('/').pop();
    if (urlLastPart.includes('?')) {
        urlLastPart = urlLastPart.split('?')[0];
    }

    const pageName = Object.keys(PAGES).find(page => page.toLowerCase() === urlLastPart.toLowerCase());
    return pageName || Object.keys(PAGES)[0];
}

// Create a wrapper component that uses useLocation inside the Router context
function PagesContent() {
    const location = useLocation();
    const currentPage = _getCurrentPage(location.pathname);
    
    return (
        <Layout currentPageName={currentPage}>
            <Routes>            
                
                    <Route path="/" element={<Dashboard />} />
                
                
                <Route path="/Dashboard" element={<Dashboard />} />
                
                <Route path="/Upload" element={<Upload />} />
                
                <Route path="/Reconciliation" element={<Reconciliation />} />
                
                <Route path="/Users" element={<Users />} />
                
                <Route path="/QuickCapture" element={<QuickCapture />} />
                
                <Route path="/Categories" element={<Categories />} />
                
                <Route path="/Settings" element={<Settings />} />
                
                <Route path="/MissingReceipts" element={<MissingReceipts />} />
                
            </Routes>
        </Layout>
    );
}

export default function Pages() {
    return (
        <Router>
            <PagesContent />
        </Router>
    );
}