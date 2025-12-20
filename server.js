const express = require('express')
const fs = require('fs')
const app = express()
const fileUpload = require("express-fileupload")
const session = require('express-session')

app.use(express.static('public'))
app.set('view engine', 'ejs')
app.use(express.urlencoded({ extended: true }))
app.use(fileUpload({}))

const data_file = "data/products.json"
const data_file2 = "data/auth-users.json"

app.use(session({
    secret: "my-secret-session", 
    resave: false,
    saveUninitialized: false,
    cookie: { 
        maxAge: 1000 * 60 * 60 * 24, // 24 hours
        httpOnly: true,
        secure: false
    }
}))

app.use((req, res, next) => {
    res.locals.user = req.session.user
    next()
})

let products = loadData()
let users = loadUser()

function loadData() {
    if (!fs.existsSync(data_file)) {
        fs.writeFileSync(data_file, "[]")
        return [];
    }
    const fileData = fs.readFileSync(data_file, "utf8")
    return JSON.parse(fileData)
}

function saveData(products) {
    return fs.writeFileSync(data_file, JSON.stringify(products, null, 2))
}

function loadUser() {
    if (!fs.existsSync(data_file2)) {
        fs.writeFileSync(data_file2, "[]")
        return [];
    }
    const fileData = fs.readFileSync(data_file2, "utf8")
    return JSON.parse(fileData)
}

function saveUser(usersArray) {
    return fs.writeFileSync(data_file2, JSON.stringify(usersArray, null, 2))
}

// Middleware to check if user is logged in
function checkLogin(req, res, next) {
    if (req.session.user) {
        return next()
    }
    // Handle AJAX requests differently
    if (req.xhr || req.headers.accept.indexOf('json') > -1) {
        return res.status(401).json({ 
            success: false, 
            message: "Please login first" 
        })
    }
    return res.redirect("/login?msg=You are not authorized to perform this operation. Please login.")
}
// Routes
app.get('/', (req, res) => {
    res.send("<h1>This is the home page</h1>")
})

app.get('/products', (req, res) => {
    res.render("products-display", {
        products, 
        message: req.query.message
    })
})

app.delete('/delete/:id', checkLogin, (req, res) => {
    const id = Number(req.params.id);
    const index = products.findIndex(p => p.id === id);

    if (index !== -1) {
        const imagePath = "public/uploads/" + products[index].image;
        if (products[index].image && fs.existsSync(imagePath)) {
            fs.unlinkSync(imagePath);
        }
        products.splice(index, 1);
        saveData(products);
        return res.json({ success: true }); 
    } else {
        return res.json({ success: false, message: "Product not found" });
    }
})

app.get('/edit', checkLogin, (req, res) => {
    const id = Number(req.query.id)
    const product = products.find(p => p.id === id)
    
    if (!product) {
        return res.redirect('/products?message=Product not found')
    }
    
    res.render('edit', { products: product })
})

app.get('/add', checkLogin, (req, res) => {
    res.render('add')
})

app.post('/products', checkLogin, (req, res) => {
    const id = Number(req.query.id);
    const index = products.findIndex(p => p.id === id);

    if (index === -1) {
        return res.redirect('/products?message=Product not Found')
    }
    
    let imageName = products[index].image;
    
    if (req.files && req.files.image) {
        // Delete old image if exists
        if (products[index].image) {
            const oldImage = "public/uploads/" + products[index].image
            if (fs.existsSync(oldImage)) {
                fs.unlinkSync(oldImage)
            }
        }
        imageName = Date.now() + "_" + req.files.image.name;
        req.files.image.mv("public/uploads/" + imageName);
    }
    
    products[index] = { 
        ...products[index],
        title: req.body.title,
        category: req.body.category,
        original_price: Number(req.body.original_price),
        discounted_price: Number(req.body.discounted_price),
        available: req.body.available === "true",
        rating: Number(req.body.rating),
        stock: Number(req.body.stock),
        image: imageName
    }
    
    saveData(products)
    return res.redirect(`/products?message=Product ${products[index].title} updated Successfully`)
})

app.post('/add', checkLogin, (req, res) => {
    const newid = products.length > 0 ? products[products.length - 1].id + 1 : 1

    let imageName = null
    if (req.files && req.files.image) {
        imageName = Date.now() + "_" + req.files.image.name
        req.files.image.mv("public/uploads/" + imageName)
    }
    
    const newProduct = {
        id: newid,
        title: req.body.title,
        category: req.body.category,
        original_price: Number(req.body.original_price),
        discounted_price: Number(req.body.discounted_price),
        available: req.body.available === "true",
        rating: Number(req.body.rating),
        stock: Number(req.body.stock),
        image: imageName
    }
    
    products.push(newProduct)
    saveData(products)
    res.redirect('/products?message=Product added successfully!')
})

app.post('/remove-image', checkLogin, (req, res) => {
    const id = Number(req.body.id)
    const index = products.findIndex(p => p.id === id)

    if (index !== -1 && products[index].image) {
        const imagePath = "public/uploads/" + products[index].image
        if (fs.existsSync(imagePath)) {
            fs.unlinkSync(imagePath)
        }
        products[index].image = null
        saveData(products)
        return res.json({ success: true })
    } else {
        return res.json({ success: false })
    }
})

app.get('/signup', (req, res) => {
    const message = req.query.msg || null
    res.render("register", { msg: message })
})

app.post('/signup', (req, res) => {
    const data = req.body
    const user = loadUser()
    
    const emailExists = user.find(u => u.email === data.email)
    if (emailExists) {
        return res.render('register', {
            msg: "The email is already registered with an account"
        })
    }
    
    if (data.password !== data.cpassword) {
        return res.render('register', {
            msg: "Passwords do not match"
        })
    }
    
    // Create new user
    const newUser = {
        id: users.length > 0 ? users[users.length - 1].id + 1 : 1,
        name: data.name,
        email: data.email,
        password: data.password
    }
    
    users.push(newUser)
    saveUser(users)
    
    res.redirect('/login?msg=Registration Successful, Please Login')
})

// Login routes
app.get("/login", (req, res) => {
    const message = req.query.msg || null
    res.render("login", { msg: message })
})

app.post("/login", (req, res) => {
    const { email, password } = req.body
    const currentUsers = loadUser()
    const user = currentUsers.find(u => u.email === email)

    if (!user) {
        res.redirect('/login?msg=Email not found')
    }
    
    if (user.password === password) {
        req.session.user = {
            id: user.id,
            name: user.name,
            email: user.email
        }
        
        req.session.save((err) => {
            if (err) {
                console.error('Session save error:', err)
                res.redirect('/login?msg=Session Error');
            }
            res.redirect('/products');
        })
    } else {
        res.render("login", { msg: "Incorrect Password" })
    }
})

// Logout route
app.get("/logout", checkLogin, (req, res) => {
    req.session.destroy(err => {
        res.clearCookie('connect.sid')
        if (err) {
            console.error('Logout error:', err)
            res.redirect('/products?message=Error logging out')
        }
        res.redirect("/login?msg=You have been logged out successfully.")
    })
})

app.listen(3000, () => {
    console.log("Server is listening on port 3000")
})