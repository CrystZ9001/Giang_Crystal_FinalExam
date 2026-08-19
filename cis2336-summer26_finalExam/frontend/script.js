async function searchStudent(event) {
    event.preventDefault();
    const name = document.getElementById('studentName').value;

    try {
        const response = await fetch('http://localhost:3000/find-student', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name })
        });

        if (response.status === 404) {
            alert("Cannot find the student.");
            return;
        }

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            alert(error.error || "An error occurred while searching for the student.");
            return;
        }

        const student = await response.json();
        document.getElementById('resultTable').innerHTML = `
            <tr>
                <td>${student.name}</td>
                <td>${student.id}</td>
                <td>${student.phone}</td>
                <td>${student.zip}</td>
                <td><button type="button" onclick="deleteStudent('${encodeURIComponent(student.name)}')">Delete</button></td>
            </tr>
        `;
    } catch (error) {
        console.error("Error:", error);
        alert("Cannot connect to the student server. Start it with `node server.js` in the backend folder and try again.");
    }
}

async function deleteStudent(encodedName) {
    const name = decodeURIComponent(encodedName);

    if (!confirm(`Delete student ${name}?`)) {
        return;
    }

    try {
        const response = await fetch('http://localhost:3000/delete-student', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name })
        });

        if (response.status === 404) {
            alert("Student not found or already deleted.");
            return;
        }

        if (!response.ok) {
            const error = await response.json();
            alert(`Error: ${error.error}`);
            return;
        }

        alert("Student deleted successfully.");
        document.getElementById('resultTable').innerHTML = '';
    } catch (error) {
        console.error("Error:", error);
        alert("An error occurred while deleting the student.");
    }
}

async function addStudent(event) {
    event.preventDefault();
    const name = document.getElementById('addName').value;
    const id = document.getElementById('addId').value;
    const phone = document.getElementById('addPhone').value;
    const zip = document.getElementById('addZip').value;

    try {
        const response = await fetch('http://localhost:3000/add-student', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name, id, phone, zip })
        });

        if (!response.ok) {
            const error = await response.json();
            alert(`Error: ${error.error}`);
            return;
        }

        alert("Student added successfully!");
        document.querySelector('form[onsubmit="addStudent(event)"]').reset();
    } catch (error) {
        console.error("Error:", error);
        alert("An error occurred while adding the student.");
    }
}

async function loadEnrollmentOptions() {
    const studentSelect = document.getElementById('enrollmentStudent');
    const courseSelect = document.getElementById('enrollmentCourse');
    const listCourseSelect = document.getElementById('listCourse');
    if (!studentSelect || !courseSelect || !listCourseSelect) {
        return;
    }

    try {
        const [studentsResponse, coursesResponse] = await Promise.all([
            fetch('http://localhost:3000/students'),
            fetch('http://localhost:3000/courses')
        ]);
        if (!studentsResponse.ok || !coursesResponse.ok) {
            throw new Error('Unable to load enrollment options');
        }

        const students = await studentsResponse.json();
        const courses = await coursesResponse.json();
        studentSelect.replaceChildren(new Option('Select a student', ''));
        courseSelect.replaceChildren(new Option('Select a course', ''));
        listCourseSelect.replaceChildren(new Option('Select a course', ''));

        students.forEach((student) => {
            studentSelect.add(new Option(`${student.name} (${student.id})`, student.id));
        });
        courses.forEach((course) => {
            const label = `${course.id} - ${course.name}`;
            courseSelect.add(new Option(label, course.id));
            listCourseSelect.add(new Option(label, course.id));
        });

        if (students.length === 0) {
            studentSelect.replaceChildren(new Option('No students available', ''));
        }
        if (courses.length === 0) {
            courseSelect.replaceChildren(new Option('No courses available', ''));
            listCourseSelect.replaceChildren(new Option('No courses available', ''));
        }
    } catch (error) {
        console.error('Error loading enrollment options:', error);
        studentSelect.replaceChildren(new Option('Unable to load students', ''));
        courseSelect.replaceChildren(new Option('Unable to load courses', ''));
        listCourseSelect.replaceChildren(new Option('Unable to load courses', ''));
        document.getElementById('enrollmentStatus').textContent =
            'Cannot connect to the student server. Start the backend and refresh this page.';
    }
}

async function addCourse(event) {
    event.preventDefault();
    const id = document.getElementById('courseId').value;
    const name = document.getElementById('courseName').value;
    const status = document.getElementById('courseStatus');

    try {
        const response = await fetch('http://localhost:3000/add-course', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, name })
        });
        const result = await response.json();
        if (!response.ok) {
            status.textContent = result.error || 'Unable to add course.';
            return;
        }

        status.textContent = 'Course added successfully.';
        document.querySelector('form[onsubmit="addCourse(event)"]').reset();
        await loadEnrollmentOptions();
    } catch (error) {
        console.error('Error adding course:', error);
        status.textContent = 'Cannot connect to the student server.';
    }
}

async function enrollStudent(event) {
    event.preventDefault();
    const studentId = document.getElementById('enrollmentStudent').value;
    const courseId = document.getElementById('enrollmentCourse').value;
    const status = document.getElementById('enrollmentStatus');

    try {
        const response = await fetch('http://localhost:3000/enrollments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ studentId, courseId })
        });
        const result = await response.json();
        if (!response.ok) {
            status.textContent = result.error || 'Unable to enroll student.';
            return;
        }

        status.textContent = 'Student enrolled successfully.';
    } catch (error) {
        console.error('Error enrolling student:', error);
        status.textContent = 'Cannot connect to the student server.';
    }
}

async function listEnrolledStudents(event) {
    event.preventDefault();
    const courseId = document.getElementById('listCourse').value;
    const table = document.getElementById('enrolledStudentsTable');
    const status = document.getElementById('listStatus');
    table.replaceChildren();

    try {
        const response = await fetch(`http://localhost:3000/courses/${encodeURIComponent(courseId)}/students`);
        const result = await response.json();
        if (!response.ok) {
            status.textContent = result.error || 'Unable to list students.';
            return;
        }

        result.forEach((student) => {
            const row = table.insertRow();
            [student.name, student.id, student.phone, student.zip].forEach((value) => {
                row.insertCell().textContent = value;
            });
        });
        status.textContent = result.length === 0 ? 'No students are enrolled in this course.' : '';
    } catch (error) {
        console.error('Error listing enrolled students:', error);
        status.textContent = 'Cannot connect to the student server.';
    }
}

document.addEventListener('DOMContentLoaded', loadEnrollmentOptions);
