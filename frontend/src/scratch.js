fetch('http://localhost:8000/api/v1/auth/login', {
    method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded'}, body: new URLSearchParams({
        username: 'applicant@university.edu', password: 'StrongPassword123!'
    })
})
    .then(r => r.json())
    .then(data => {
        if (data.access_token) {
            localStorage.setItem('token', data.access_token);
            console.log('✅ Token successfully stored in localStorage!');
            location.reload();
        } else {
            console.error('Login error:', data);
        }
    });

// Register
fetch('http://localhost:8000/api/v1/auth/register', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
        email: 'applicant@university.edu',
        full_name: 'Alex Rivera', password: 'StrongPassword123!', role: 'seeker'
    })
}).then(r => r.json()).then(data => {
    if (data.access_token) {
        localStorage.setItem('token', data.access_token);
        console.log('✅ Registered and token saved! Token:', data.access_token);
        location.reload();
    } else {
        console.log('Already registered or response:', data);
    }
}).catch(err => console.error(err));


const token = localStorage.getItem('token');
const headers = {
    'Content-Type': 'application/json', 'Authorization': `Bearer ${token}`
};
// 1\. Create CloudScale Labs (Wishlist)
await fetch('http://localhost:8000/api/v1/applications/', {
    method: 'POST', headers, body: JSON.stringify({
        job_title: 'Backend Python Engineer',
        company_name: 'CloudScale Labs', location: 'Remote',
        source_url: 'https://example.com/jobs/123',
        description: 'Seeking Python engineer with FastAPI, Docker, and PostgreSQL experience.',
        stage: 'Wishlist'
    })
});
// 2\. Create Northstar FinTech (Applied)
await fetch('http://localhost:8000/api/v1/applications/', {
    method: 'POST', headers, body: JSON.stringify({
        job_title: 'Full-Stack Developer',
        company_name: 'Northstar FinTech',
        location: 'Austin, TX',
        source_url: 'https://example.com/jobs/456',
        description: 'Develop React 19 and FastAPI applications with PostgreSQL.',
        stage: 'Applied'
    })
});
console.log('✅ Sample applications created! Reloading...');
location.reload();

// Login
fetch('http://localhost:8000/api/v1/auth/login', {
	method: 'POST',
	headers: { 'Content-Type': 'application/json' },
	body: JSON.stringify({
		email: 'applicant@university.edu',
		password: 'StrongPassword123!'
	})
})
.then(r => r.json()) .then(data => {
if (data.access_token) {
	localStorage.setItem('token', data.access_token);
	console.log('✅ Fresh token obtained and saved! Reloading dashboard...'); location.reload();
} else {
	console.error('Login failed:', data);
}
}).catch(err => console.error('Network or server error:', err));