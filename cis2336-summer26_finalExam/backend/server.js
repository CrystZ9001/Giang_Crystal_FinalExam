const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const DATA_FILE = path.join(__dirname, 'students.json');
const COURSES_FILE = path.join(__dirname, 'courses.json');
const ENROLLMENTS_FILE = path.join(__dirname, 'enrollments.json');

async function loadStudents() {
    try {
        const data = await fs.promises.readFile(DATA_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        if (error.code === 'ENOENT') {
            return [];
        }
        console.error('Error reading students file:', error);
        return [];
    }
}

async function saveStudents(students) {
    try {
        await fs.promises.writeFile(DATA_FILE, JSON.stringify(students, null, 2), 'utf8');
    } catch (error) {
        console.error('Error writing students file:', error);
        throw error;
    }
}

async function loadJsonFile(file) {
    try {
        const data = await fs.promises.readFile(file, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        if (error.code === 'ENOENT') {
            return [];
        }
        console.error(`Error reading ${file}:`, error);
        return [];
    }
}

async function saveJsonFile(file, data) {
    await fs.promises.writeFile(file, JSON.stringify(data, null, 2), 'utf8');
}

// Endpoint to search for a student by name
app.post('/find-student', async (req, res) => {
    try {
        const { name } = req.body;
        const searchName = typeof name === 'string' ? name.trim() : '';
        if (!searchName) {
            return res.status(400).send({ error: 'Student name is required' });
        }

        const students = await loadStudents();
        const student = students.find((item) =>
            typeof item.name === 'string' && item.name.trim().toLowerCase() === searchName.toLowerCase()
        );
        if (!student) {
            return res.status(404).send({ error: 'Student not found' });
        }

        res.send(student);
    } catch (error) {
        console.error('Error finding student:', error);
        res.status(500).send({ error: 'Internal server error' });
    }
});

// Endpoint to save a student
app.post('/add-student', async (req, res) => {
    try {
        const { name, id, phone, zip } = req.body;
        if (!name || !id || !phone || !zip) {
            return res.status(400).send({ error: 'All fields (name, id, phone, zip) are required' });
        }

        const students = await loadStudents();
        const newStudent = { name, id, phone, zip };
        students.push(newStudent);
        await saveStudents(students);

        res.status(201).send({ message: 'Student added successfully', student: newStudent });
    } catch (error) {
        console.error('Error adding student:', error);
        res.status(500).send({ error: 'Internal server error' });
    }
});

// Endpoint to delete a student by name
app.post('/delete-student', async (req, res) => {
    try {
        const { name } = req.body;
        if (!name) {
            return res.status(400).send({ error: 'Student name is required' });
        }

        const students = await loadStudents();
        const index = students.findIndex((item) => item.name === name);
        if (index === -1) {
            return res.status(404).send({ error: 'Student not found' });
        }

        const deletedStudent = students.splice(index, 1)[0];
        await saveStudents(students);

        res.send({ message: 'Student deleted successfully', student: deletedStudent });
    } catch (error) {
        console.error('Error deleting student:', error);
        res.status(500).send({ error: 'Internal server error' });
    }
});

// Endpoints used by the enrollment form
app.get('/students', async (req, res) => {
    res.send(await loadStudents());
});

app.get('/courses', async (req, res) => {
    res.send(await loadJsonFile(COURSES_FILE));
});

app.post('/add-course', async (req, res) => {
    try {
        const { id, name } = req.body;
        const courseId = typeof id === 'string' ? id.trim() : '';
        const courseName = typeof name === 'string' ? name.trim() : '';
        if (!courseId || !courseName) {
            return res.status(400).send({ error: 'Class ID and class name are required' });
        }

        const courses = await loadJsonFile(COURSES_FILE);
        const courseExists = courses.some((course) =>
            String(course.id).toLowerCase() === courseId.toLowerCase()
        );
        if (courseExists) {
            return res.status(409).send({ error: 'A course with this class ID already exists' });
        }

        const newCourse = { id: courseId, name: courseName };
        courses.push(newCourse);
        await saveJsonFile(COURSES_FILE, courses);

        res.status(201).send({ message: 'Course added successfully', course: newCourse });
    } catch (error) {
        console.error('Error adding course:', error);
        res.status(500).send({ error: 'Internal server error' });
    }
});

app.get('/courses/:courseId/students', async (req, res) => {
    try {
        const courses = await loadJsonFile(COURSES_FILE);
        const course = courses.find((item) => String(item.id) === String(req.params.courseId));
        if (!course) {
            return res.status(404).send({ error: 'Course not found' });
        }

        const students = await loadStudents();
        const enrollments = await loadJsonFile(ENROLLMENTS_FILE);
        const enrolledStudentIds = enrollments
            .filter((item) => String(item.courseId) === String(course.id))
            .map((item) => String(item.studentId));
        const enrolledStudents = students.filter((student) =>
            enrolledStudentIds.includes(String(student.id))
        );

        res.send(enrolledStudents.map(({ name, id, phone, zip }) => ({ name, id, phone, zip })));
    } catch (error) {
        console.error('Error listing enrolled students:', error);
        res.status(500).send({ error: 'Internal server error' });
    }
});

app.post('/enrollments', async (req, res) => {
    try {
        const { studentId, courseId } = req.body;
        if (!studentId || !courseId) {
            return res.status(400).send({ error: 'Student and course are required' });
        }

        const students = await loadStudents();
        const courses = await loadJsonFile(COURSES_FILE);
        const student = students.find((item) => String(item.id) === String(studentId));
        const course = courses.find((item) => String(item.id) === String(courseId));

        if (!student) {
            return res.status(404).send({ error: 'Student not found' });
        }
        if (!course) {
            return res.status(404).send({ error: 'Course not found' });
        }

        const enrollments = await loadJsonFile(ENROLLMENTS_FILE);
        const alreadyEnrolled = enrollments.some((item) =>
            String(item.studentId) === String(studentId) && String(item.courseId) === String(courseId)
        );
        if (alreadyEnrolled) {
            return res.status(409).send({ error: 'Student is already enrolled in this course' });
        }

        const enrollment = { studentId: student.id, courseId: course.id };
        enrollments.push(enrollment);
        await saveJsonFile(ENROLLMENTS_FILE, enrollments);

        res.status(201).send({ message: 'Student enrolled successfully', enrollment });
    } catch (error) {
        console.error('Error enrolling student:', error);
        res.status(500).send({ error: 'Internal server error' });
    }
});

// Start the server
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
